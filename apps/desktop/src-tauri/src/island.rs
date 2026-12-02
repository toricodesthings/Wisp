use std::sync::{
    Arc, Mutex,
    atomic::{AtomicBool, Ordering},
};
use std::{thread, time::Duration};
use tauri::{App, Emitter, PhysicalPosition, PhysicalSize, State, WebviewUrl, WebviewWindow, WebviewWindowBuilder};

const REASSERT_EVERY: Duration = Duration::from_secs(2);
const CURSOR_EVERY: Duration = Duration::from_millis(33);
#[cfg(windows)]
const STAGE_W: f64 = 720.0;
#[cfg(windows)]
const STAGE_H: f64 = 680.0;
#[cfg(windows)]
const STAGE_SUBCLASS_ID: usize = 0x5753_5031;

pub struct PreviousFocus(pub Mutex<Option<Option<isize>>>);
pub struct HideFullscreen(pub Arc<AtomicBool>);
pub struct OutsideWatch(pub Mutex<Option<u32>>);
pub struct TypingWatch(pub Mutex<Option<u32>>);
pub struct FollowCursor(pub Arc<AtomicBool>);

type Point = (i32, i32);
type CursorSample = (Point, Point, f64);

#[cfg(windows)]
static OUTSIDE_TX: Mutex<Option<std::sync::mpsc::SyncSender<(i32, i32)>>> = Mutex::new(None);
#[cfg(windows)]
static TYPING_TX: Mutex<Option<std::sync::mpsc::SyncSender<()>>> = Mutex::new(None);

pub fn top_center(screen_x: i32, screen_y: i32, screen_width: u32, width: u32) -> PhysicalPosition<i32> {
    PhysicalPosition::new(screen_x + (screen_width as i32 - width as i32) / 2, screen_y)
}

pub fn stage_offset_x(hwnd_w: i32, stage_w: i32) -> i32 {
    (hwnd_w - stage_w) / 2
}

pub fn is_outside(rect: (i32, i32, i32, i32), x: i32, y: i32) -> bool {
    let (left, top, right, bottom) = rect;
    x < left || x >= right || y < top || y >= bottom
}

pub fn to_local(cursor: Point, origin: Point, scale: f64) -> (f64, f64) {
    (
        f64::from(cursor.0 - origin.0) / scale,
        f64::from(cursor.1 - origin.1) / scale,
    )
}

pub fn should_hide(state: i32, enabled: bool) -> bool {
    // QUNS_BUSY (2), QUNS_RUNNING_D3D_FULL_SCREEN (3), QUNS_PRESENTATION_MODE (4).
    enabled && matches!(state, 2..=4)
}

// Matches text-entry virtual keys only (letters, digits, punctuation, space/edit keys); never logs or emits the key.
pub fn is_typing_key(vk: u32) -> bool {
    matches!(
        vk,
        0x08 | 0x09
            | 0x0D
            | 0x20
            | 0x2E
            | 0x30..=0x39
            | 0x41..=0x5A
            | 0x60..=0x6F
            | 0xBA..=0xC0
            | 0xDB..=0xDF
            | 0xE2
    )
}

fn place(window: &WebviewWindow, width: u32, resize: Option<PhysicalSize<u32>>) -> tauri::Result<()> {
    let Some(monitor) = window.primary_monitor()? else {
        return Ok(());
    };
    let (origin, screen) = (monitor.position(), monitor.size());
    set_bounds(window, top_center(origin.x, origin.y, screen.width, width), resize)
}

#[cfg(windows)]
fn set_bounds(
    window: &WebviewWindow,
    at: PhysicalPosition<i32>,
    resize: Option<PhysicalSize<u32>>,
) -> tauri::Result<()> {
    use windows::Win32::UI::WindowsAndMessaging::{
        HWND_TOPMOST, SWP_ASYNCWINDOWPOS, SWP_NOACTIVATE, SWP_NOSIZE, SetWindowPos,
    };
    let hwnd = window.hwnd()?;
    let (width, height, flags) = match resize {
        // Runs on the main thread from fit(); synchronous SetWindowPos fires WM_SIZE before DWM commits so the
        // parent HWND and fixed-stage WRY_WEBVIEW child stay screen-locked in the same frame.
        Some(size) => (size.width as i32, size.height as i32, SWP_NOACTIVATE),
        None => (0, 0, SWP_ASYNCWINDOWPOS | SWP_NOACTIVATE | SWP_NOSIZE),
    };
    unsafe { SetWindowPos(hwnd, Some(HWND_TOPMOST), at.x, at.y, width, height, flags) }.ok();
    if resize.is_some() {
        crate::backdrop::sync_bounds(hwnd, at.x, at.y, width, height);
    } else {
        crate::backdrop::restack(hwnd);
    }
    Ok(())
}

#[cfg(not(windows))]
fn set_bounds(
    window: &WebviewWindow,
    at: PhysicalPosition<i32>,
    resize: Option<PhysicalSize<u32>>,
) -> tauri::Result<()> {
    if let Some(size) = resize {
        window.set_size(size)?;
    }
    window.set_position(at)?;
    window.set_always_on_top(true)
}

static FIRST_SHOW: std::sync::Once = std::sync::Once::new();
static HIDDEN: AtomicBool = AtomicBool::new(false);

#[tauri::command]
pub fn fit(window: WebviewWindow, width: f64, height: f64) -> tauri::Result<()> {
    let scale = window.scale_factor()?;
    let size = PhysicalSize::new((width * scale).round() as u32, (height * scale).round() as u32);
    #[cfg(windows)]
    {
        let win = window.clone();
        let _ = window.run_on_main_thread(move || {
            let _ = place(&win, size.width, Some(size));
            FIRST_SHOW.call_once(|| {
                let _ = win.show();
            });
            if let Ok(hwnd) = win.hwnd() {
                crate::backdrop::mark_shown(hwnd);
            }
        });
        Ok(())
    }
    #[cfg(not(windows))]
    {
        place(&window, size.width, Some(size))?;
        FIRST_SHOW.call_once(|| {
            let _ = window.show();
        });
        Ok(())
    }
}

#[tauri::command]
pub fn focus(window: WebviewWindow, on: bool, previous: State<'_, PreviousFocus>) -> tauri::Result<()> {
    #[cfg(windows)]
    {
        use windows::Win32::Foundation::HWND;
        use windows::Win32::UI::WindowsAndMessaging::{
            GetForegroundWindow, HWND_TOPMOST, SWP_ASYNCWINDOWPOS, SWP_NOACTIVATE, SWP_NOMOVE, SWP_NOSIZE,
            SetForegroundWindow, SetWindowPos,
        };
        if on {
            let fg = unsafe { GetForegroundWindow() };
            let saved = (!fg.0.is_null()).then_some(fg.0 as isize);
            if let Ok(mut guard) = previous.0.lock() {
                *guard = Some(saved);
            }
            window.set_focusable(true)?;
            window.set_focus()?;
        } else if let Ok(mut guard) = previous.0.lock()
            && let Some(saved) = guard.take()
        {
            window.set_focusable(false)?;
            if let Some(raw) = saved {
                let _ = unsafe { SetForegroundWindow(HWND(raw as *mut _)) };
            }
            let hwnd = window.hwnd()?;
            let _ = unsafe {
                SetWindowPos(
                    hwnd,
                    Some(HWND_TOPMOST),
                    0,
                    0,
                    0,
                    0,
                    SWP_NOMOVE | SWP_NOSIZE | SWP_NOACTIVATE | SWP_ASYNCWINDOWPOS,
                )
            };
            crate::backdrop::restack(hwnd);
        }
        Ok(())
    }
    #[cfg(not(windows))]
    {
        let _ = previous;
        window.set_focusable(on)?;
        if on {
            window.set_focus()?;
        }
        Ok(())
    }
}

#[tauri::command]
pub fn set_hide_fullscreen(on: bool, state: State<'_, HideFullscreen>) {
    state.0.store(on, Ordering::Relaxed);
}

#[tauri::command]
pub fn watch_outside(window: WebviewWindow, on: bool, watch: State<'_, OutsideWatch>) {
    #[cfg(windows)]
    {
        use windows::Win32::Foundation::{LPARAM, RECT, WPARAM};
        use windows::Win32::UI::WindowsAndMessaging::{GetWindowRect, PostThreadMessageW, WM_QUIT};
        let Ok(mut thread_id) = watch.0.lock() else {
            return;
        };
        if let Some(id) = thread_id.take() {
            let _ = unsafe { PostThreadMessageW(id, WM_QUIT, WPARAM(0), LPARAM(0)) };
        }
        if let Ok(mut tx) = OUTSIDE_TX.lock() {
            *tx = None;
        }
        if on {
            let (tx, rx) = std::sync::mpsc::sync_channel::<(i32, i32)>(1);
            if let Ok(mut guard) = OUTSIDE_TX.lock() {
                *guard = Some(tx);
            }
            let win = window.clone();
            thread::spawn(move || {
                while let Ok((x, y)) = rx.recv() {
                    if let Ok(hwnd) = win.hwnd() {
                        let mut rect = RECT::default();
                        if unsafe { GetWindowRect(hwnd, &mut rect) }.is_ok()
                            && is_outside((rect.left, rect.top, rect.right, rect.bottom), x, y)
                        {
                            let _ = win.emit("outside", ());
                        }
                    }
                }
            });
            let (started, ready) = std::sync::mpsc::channel();
            thread::spawn(move || watch_clicks(started));
            *thread_id = ready.recv().ok();
        }
    }
    #[cfg(not(windows))]
    let _ = (window, on, watch);
}

// A low-level hook sees clicks on other apps without Wisp taking focus; it only exists while Open.
#[cfg(windows)]
fn watch_clicks(started: std::sync::mpsc::Sender<u32>) {
    use windows::Win32::System::Threading::GetCurrentThreadId;
    use windows::Win32::UI::WindowsAndMessaging::{
        GetMessageW, MSG, PM_NOREMOVE, PeekMessageW, SetWindowsHookExW, UnhookWindowsHookEx, WH_MOUSE_LL,
    };
    let Ok(hook) = (unsafe { SetWindowsHookExW(WH_MOUSE_LL, Some(on_mouse), None, 0) }) else {
        return;
    };
    let mut msg = MSG::default();
    // Creates the message queue before the id is shared, so WM_QUIT can't be lost.
    let _ = unsafe { PeekMessageW(&mut msg, None, 0, 0, PM_NOREMOVE) };
    let _ = started.send(unsafe { GetCurrentThreadId() });
    while unsafe { GetMessageW(&mut msg, None, 0, 0) }.as_bool() {}
    let _ = unsafe { UnhookWindowsHookEx(hook) };
}

#[cfg(windows)]
unsafe extern "system" fn on_mouse(
    code: i32,
    wparam: windows::Win32::Foundation::WPARAM,
    lparam: windows::Win32::Foundation::LPARAM,
) -> windows::Win32::Foundation::LRESULT {
    use windows::Win32::UI::WindowsAndMessaging::{
        CallNextHookEx, MSLLHOOKSTRUCT, WM_LBUTTONDOWN, WM_MBUTTONDOWN, WM_RBUTTONDOWN,
    };
    if code >= 0
        && matches!(wparam.0 as u32, WM_LBUTTONDOWN | WM_RBUTTONDOWN | WM_MBUTTONDOWN)
        && let Ok(guard) = OUTSIDE_TX.try_lock()
        && let Some(tx) = guard.as_ref()
    {
        let pt = unsafe { (*(lparam.0 as *const MSLLHOOKSTRUCT)).pt };
        let _ = tx.try_send((pt.x, pt.y));
    }
    unsafe { CallNextHookEx(None, code, wparam, lparam) }
}

#[tauri::command]
pub fn watch_typing(window: WebviewWindow, on: bool, watch: State<'_, TypingWatch>) {
    #[cfg(windows)]
    {
        use windows::Win32::Foundation::{LPARAM, WPARAM};
        use windows::Win32::UI::WindowsAndMessaging::{PostThreadMessageW, WM_QUIT};
        let Ok(mut thread_id) = watch.0.lock() else {
            return;
        };
        if on == thread_id.is_some() {
            return;
        }
        if let Some(id) = thread_id.take() {
            let _ = unsafe { PostThreadMessageW(id, WM_QUIT, WPARAM(0), LPARAM(0)) };
        }
        if let Ok(mut tx) = TYPING_TX.lock() {
            *tx = None;
        }
        if on {
            let (tx, rx) = std::sync::mpsc::sync_channel::<()>(1);
            if let Ok(mut guard) = TYPING_TX.lock() {
                *guard = Some(tx);
            }
            let win = window.clone();
            thread::spawn(move || {
                const THROTTLE: Duration = Duration::from_millis(400);
                let mut last: Option<std::time::Instant> = None;
                while rx.recv().is_ok() {
                    if last.is_some_and(|t| t.elapsed() < THROTTLE) || is_own_foreground() {
                        continue;
                    }
                    last = Some(std::time::Instant::now());
                    let _ = win.emit("desktop-typing", ());
                }
            });
            let (started, ready) = std::sync::mpsc::channel();
            thread::spawn(move || watch_keys(started));
            *thread_id = ready.recv().ok();
        }
    }
    #[cfg(not(windows))]
    let _ = (window, on, watch);
}

#[cfg(windows)]
fn is_own_foreground() -> bool {
    use windows::Win32::UI::WindowsAndMessaging::{GetForegroundWindow, GetWindowThreadProcessId};
    let fg = unsafe { GetForegroundWindow() };
    if fg.0.is_null() {
        return false;
    }
    let mut pid = 0u32;
    unsafe { GetWindowThreadProcessId(fg, Some(&mut pid)) };
    pid == std::process::id()
}

// Low-level keyboard hook for external typing activity; never inspects, stores or transmits which key was pressed.
#[cfg(windows)]
fn watch_keys(started: std::sync::mpsc::Sender<u32>) {
    use windows::Win32::System::Threading::GetCurrentThreadId;
    use windows::Win32::UI::WindowsAndMessaging::{
        GetMessageW, MSG, PM_NOREMOVE, PeekMessageW, SetWindowsHookExW, UnhookWindowsHookEx, WH_KEYBOARD_LL,
    };
    let Ok(hook) = (unsafe { SetWindowsHookExW(WH_KEYBOARD_LL, Some(on_key), None, 0) }) else {
        return;
    };
    let mut msg = MSG::default();
    let _ = unsafe { PeekMessageW(&mut msg, None, 0, 0, PM_NOREMOVE) };
    let _ = started.send(unsafe { GetCurrentThreadId() });
    while unsafe { GetMessageW(&mut msg, None, 0, 0) }.as_bool() {}
    let _ = unsafe { UnhookWindowsHookEx(hook) };
}

#[cfg(windows)]
unsafe extern "system" fn on_key(
    code: i32,
    wparam: windows::Win32::Foundation::WPARAM,
    lparam: windows::Win32::Foundation::LPARAM,
) -> windows::Win32::Foundation::LRESULT {
    use windows::Win32::UI::Input::KeyboardAndMouse::{GetAsyncKeyState, VK_CONTROL, VK_LWIN, VK_MENU, VK_RWIN};
    use windows::Win32::UI::WindowsAndMessaging::{CallNextHookEx, KBDLLHOOKSTRUCT, WM_KEYDOWN};
    if code >= 0 && wparam.0 as u32 == WM_KEYDOWN {
        let vk = unsafe { (*(lparam.0 as *const KBDLLHOOKSTRUCT)).vkCode };
        let shortcut = unsafe {
            GetAsyncKeyState(i32::from(VK_CONTROL.0)) < 0
                || GetAsyncKeyState(i32::from(VK_MENU.0)) < 0
                || GetAsyncKeyState(i32::from(VK_LWIN.0)) < 0
                || GetAsyncKeyState(i32::from(VK_RWIN.0)) < 0
        };
        if !shortcut
            && is_typing_key(vk)
            && let Ok(guard) = TYPING_TX.try_lock()
            && let Some(tx) = guard.as_ref()
        {
            let _ = tx.try_send(());
        }
    }
    unsafe { CallNextHookEx(None, code, wparam, lparam) }
}

#[tauri::command]
pub fn follow_cursor(on: bool, state: State<'_, FollowCursor>) {
    state.0.store(on, Ordering::Relaxed);
}

#[cfg(windows)]
fn cursor_and_origin(window: &WebviewWindow) -> Option<CursorSample> {
    use windows::Win32::Foundation::{POINT, RECT};
    use windows::Win32::UI::HiDpi::GetDpiForWindow;
    use windows::Win32::UI::WindowsAndMessaging::{FindWindowExW, GetCursorPos, GetWindowRect};
    use windows_core::w;
    let hwnd = window.hwnd().ok()?;
    let origin_hwnd = unsafe { FindWindowExW(Some(hwnd), None, w!("WRY_WEBVIEW"), None) }.unwrap_or(hwnd);
    let (mut pt, mut rect) = (POINT::default(), RECT::default());
    unsafe { GetCursorPos(&mut pt) }.ok()?;
    unsafe { GetWindowRect(origin_hwnd, &mut rect) }.ok()?;
    let dpi = unsafe { GetDpiForWindow(hwnd) };
    Some(((pt.x, pt.y), (rect.left, rect.top), f64::from(dpi.max(96)) / 96.0))
}

#[cfg(not(windows))]
fn cursor_and_origin(window: &WebviewWindow) -> Option<CursorSample> {
    let cursor = window.cursor_position().ok()?;
    let origin = window.inner_position().ok()?;
    Some((
        (cursor.x as i32, cursor.y as i32),
        (origin.x, origin.y),
        window.scale_factor().ok()?,
    ))
}

// The webview only sees the pointer over the island, so the eyes get the desktop cursor from here, and only when it moves.
pub fn feed_cursor(window: WebviewWindow, on: Arc<AtomicBool>) {
    thread::spawn(move || {
        let mut last = None;
        loop {
            thread::sleep(CURSOR_EVERY);
            if !on.load(Ordering::Relaxed) || HIDDEN.load(Ordering::Relaxed) {
                last = None;
                continue;
            }
            let Some((cursor, origin, scale)) = cursor_and_origin(&window) else {
                continue;
            };
            if last == Some((cursor, origin)) {
                continue;
            }
            last = Some((cursor, origin));
            let _ = window.emit("cursor", to_local(cursor, origin, scale));
        }
    });
}

#[tauri::command]
pub fn idle_seconds() -> u32 {
    #[cfg(windows)]
    {
        use windows::Win32::System::SystemInformation::GetTickCount;
        use windows::Win32::UI::Input::KeyboardAndMouse::{GetLastInputInfo, LASTINPUTINFO};
        let mut info = LASTINPUTINFO {
            cbSize: std::mem::size_of::<LASTINPUTINFO>() as u32,
            dwTime: 0,
        };
        if unsafe { GetLastInputInfo(&mut info) }.as_bool() {
            let now = unsafe { GetTickCount() };
            return now.wrapping_sub(info.dwTime) / 1000;
        }
        0
    }
    #[cfg(not(windows))]
    {
        0
    }
}

#[cfg(windows)]
fn notification_state() -> i32 {
    use windows::Win32::UI::Shell::SHQueryUserNotificationState;
    unsafe { SHQueryUserNotificationState() }.map(|s| s.0).unwrap_or(5)
}

#[cfg(not(windows))]
fn notification_state() -> i32 {
    5
}

// Keeps WRY_WEBVIEW at a fixed centered stage size while the parent HWND shrinks/grows for native click-through,
// preventing WebView2 swapchain reallocation flashes and horizontal jumps on resize.
#[cfg(windows)]
unsafe extern "system" fn stage_subclass_proc(
    hwnd: windows::Win32::Foundation::HWND,
    msg: u32,
    wparam: windows::Win32::Foundation::WPARAM,
    lparam: windows::Win32::Foundation::LPARAM,
    uid: usize,
    _ref_data: usize,
) -> windows::Win32::Foundation::LRESULT {
    use windows::Win32::Foundation::{LRESULT, RECT};
    use windows::Win32::UI::Shell::{DefSubclassProc, RemoveWindowSubclass};
    use windows::Win32::UI::WindowsAndMessaging::{
        FindWindowExW, GetClientRect, GetWindowRect, SIZE_MINIMIZED, SWP_NOACTIVATE, SWP_NOSIZE, SWP_NOZORDER,
        SetWindowPos, WM_DESTROY, WM_SIZE,
    };
    use windows_core::w;

    match msg {
        WM_SIZE if wparam.0 != SIZE_MINIMIZED as usize => {
            if let Ok(container) = unsafe { FindWindowExW(Some(hwnd), None, w!("WRY_WEBVIEW"), None) } {
                let (mut client, mut crect) = (RECT::default(), RECT::default());
                if unsafe { GetClientRect(hwnd, &mut client) }.is_ok()
                    && unsafe { GetWindowRect(container, &mut crect) }.is_ok()
                {
                    let hwnd_w = client.right - client.left;
                    let hwnd_h = client.bottom - client.top;
                    let cw = crect.right - crect.left;
                    let ch = crect.bottom - crect.top;
                    if hwnd_w > 0 && hwnd_h > 0 && hwnd_w <= cw && hwnd_h <= ch {
                        let offset_x = stage_offset_x(hwnd_w, cw);
                        let _ = unsafe {
                            SetWindowPos(
                                container,
                                None,
                                offset_x,
                                0,
                                0,
                                0,
                                SWP_NOSIZE | SWP_NOZORDER | SWP_NOACTIVATE,
                            )
                        };
                        return LRESULT(0);
                    }
                }
            }
        }
        WM_DESTROY => {
            crate::backdrop::destroy();
            let _ = unsafe { RemoveWindowSubclass(hwnd, Some(stage_subclass_proc), uid) };
        }
        _ => {}
    }
    unsafe { DefSubclassProc(hwnd, msg, wparam, lparam) }
}

#[cfg(windows)]
fn install_fixed_stage(window: &WebviewWindow) {
    use windows::Win32::UI::Shell::SetWindowSubclass;
    use windows::Win32::UI::WindowsAndMessaging::{FindWindowExW, SWP_NOACTIVATE, SWP_NOZORDER, SetWindowPos};
    use windows_core::w;
    let Ok(hwnd) = window.hwnd() else { return };
    if let Ok(container) = unsafe { FindWindowExW(Some(hwnd), None, w!("WRY_WEBVIEW"), None) } {
        let scale = window.scale_factor().unwrap_or(1.0);
        let sw = (STAGE_W * scale).round() as i32;
        let sh = (STAGE_H * scale).round() as i32;
        let _ = unsafe { SetWindowPos(container, None, 0, 0, sw, sh, SWP_NOACTIVATE | SWP_NOZORDER) };
    }
    let _ = unsafe { SetWindowSubclass(hwnd, Some(stage_subclass_proc), STAGE_SUBCLASS_ID, 0) };
}

pub fn create(app: &App) -> tauri::Result<WebviewWindow> {
    let builder = WebviewWindowBuilder::new(app, "main", WebviewUrl::default())
        .title("Wisp")
        .visible(false)
        .focused(false)
        .focusable(false)
        .always_on_top(true)
        .visible_on_all_workspaces(true)
        .skip_taskbar(true)
        .decorations(false)
        .transparent(true)
        .shadow(false)
        // GTK freezes the size of a non-resizable window; on Windows resizable would add edge drag handles.
        .resizable(cfg!(target_os = "linux"));
    #[cfg(windows)]
    let builder = builder.inner_size(STAGE_W, STAGE_H);
    let window = builder.build()?;
    #[cfg(windows)]
    install_fixed_stage(&window);
    Ok(window)
}

pub fn keep_on_top(window: WebviewWindow, hide_fullscreen: Arc<AtomicBool>) {
    thread::spawn(move || {
        let mut hidden = false;
        loop {
            thread::sleep(REASSERT_EVERY);
            let want_hide = should_hide(notification_state(), hide_fullscreen.load(Ordering::Relaxed));
            if want_hide != hidden {
                hidden = want_hide;
                HIDDEN.store(hidden, Ordering::Relaxed);
                let _ = if hidden { window.hide() } else { window.show() };
                #[cfg(windows)]
                {
                    let win = window.clone();
                    let _ = window.run_on_main_thread(move || {
                        if let Ok(hwnd) = win.hwnd() {
                            crate::backdrop::set_fullscreen_hidden(hwnd, hidden);
                        }
                    });
                }
                let _ = window.emit("fullscreen", hidden);
            }
            if !hidden && let Ok(size) = window.outer_size() {
                let _ = place(&window, size.width, None);
            }
        }
    });
}
