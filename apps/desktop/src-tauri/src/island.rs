use std::sync::{
    Arc, Condvar, Mutex,
    atomic::{AtomicBool, Ordering},
};
use std::{thread, time::Duration};
use tauri::ipc::Channel;
use tauri::{
    App, Emitter, Manager, PhysicalPosition, PhysicalSize, State, WebviewUrl, WebviewWindow, WebviewWindowBuilder,
};

// Fullscreen state has no event, so it is polled; the placement check behind it runs far less often.
const POLL_EVERY: Duration = Duration::from_secs(2);
const REASSERT_EVERY: Duration = Duration::from_secs(15);
const CURSOR_FAST_MS: u64 = 33;
const CURSOR_IDLE_MS: u64 = 200;
const CURSOR_STILL_TICKS: u32 = 300;
pub const STAGE_W: f64 = 880.0;
#[cfg(windows)]
const STAGE_H: f64 = 680.0;
#[cfg(windows)]
const STAGE_SUBCLASS_ID: usize = 0x5753_5031;

pub struct PreviousFocus(pub Mutex<Option<Option<isize>>>);
pub struct HideFullscreen(pub Arc<AtomicBool>);
pub struct OutsideWatch(pub Arc<Mutex<Option<u32>>>);
pub struct TypingWatch(pub Arc<Mutex<Option<u32>>>);
pub struct CursorSink(pub Mutex<Option<Channel<[f32; 2]>>>);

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

// Roughly ten seconds of an unmoved cursor, then the sampler slows down until it moves again.
pub fn cursor_poll_ms(stationary_ticks: u32) -> u64 {
    if stationary_ticks >= CURSOR_STILL_TICKS {
        CURSOR_IDLE_MS
    } else {
        CURSOR_FAST_MS
    }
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
static DISPLAY_ON: AtomicBool = AtomicBool::new(true);
static FOLLOW: AtomicBool = AtomicBool::new(true);
static CURSOR_WAKE: (Mutex<()>, Condvar) = (Mutex::new(()), Condvar::new());
static TOPMOST_WAKE: (Mutex<bool>, Condvar) = (Mutex::new(false), Condvar::new());

fn cursor_wanted() -> bool {
    FOLLOW.load(Ordering::Relaxed) && !HIDDEN.load(Ordering::Relaxed) && DISPLAY_ON.load(Ordering::Relaxed)
}

// Taking the lock before notifying means a sampler that just checked the gate can't miss the wake.
fn wake_cursor() {
    if let Ok(_guard) = CURSOR_WAKE.0.lock() {
        CURSOR_WAKE.1.notify_all();
    }
}

#[cfg(windows)]
fn request_reassert() {
    if let Ok(mut pending) = TOPMOST_WAKE.0.lock() {
        *pending = true;
        TOPMOST_WAKE.1.notify_all();
    }
}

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
            if !is_own_foreground() {
                let fg = unsafe { GetForegroundWindow() };
                let saved = (!fg.0.is_null()).then_some(fg.0 as isize);
                if let Ok(mut guard) = previous.0.lock() {
                    *guard = Some(saved);
                }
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
pub async fn watch_outside(window: WebviewWindow, on: bool, watch: State<'_, OutsideWatch>) -> Result<(), String> {
    #[cfg(windows)]
    {
        let watch = watch.0.clone();
        let _ = tauri::async_runtime::spawn_blocking(move || {
            use windows::Win32::Foundation::{LPARAM, RECT, WPARAM};
            use windows::Win32::UI::WindowsAndMessaging::{GetWindowRect, PostThreadMessageW, WM_QUIT};
            let Ok(mut thread_id) = watch.lock() else {
                return;
            };
            if on == thread_id.is_some() {
                return;
            }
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
        })
        .await;
    }
    #[cfg(not(windows))]
    let _ = (window, on, watch);
    Ok(())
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
pub async fn watch_typing(window: WebviewWindow, on: bool, watch: State<'_, TypingWatch>) -> Result<(), String> {
    #[cfg(windows)]
    {
        let watch = watch.0.clone();
        let _ = tauri::async_runtime::spawn_blocking(move || {
            use windows::Win32::Foundation::{LPARAM, WPARAM};
            use windows::Win32::UI::WindowsAndMessaging::{PostThreadMessageW, WM_QUIT};
            let Ok(mut thread_id) = watch.lock() else {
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
        })
        .await;
    }
    #[cfg(not(windows))]
    let _ = (window, on, watch);
    Ok(())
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
pub fn follow_cursor(on: bool) {
    FOLLOW.store(on, Ordering::Relaxed);
    wake_cursor();
}

#[tauri::command]
pub fn subscribe_cursor(channel: Channel<[f32; 2]>, sink: State<'_, CursorSink>) {
    if let Ok(mut guard) = sink.0.lock() {
        *guard = Some(channel);
    }
}

// Origin, scale and the WRY_WEBVIEW handle are kept current by stage_subclass_proc, so sampling is one GetCursorPos.
#[cfg(windows)]
struct StageMetrics {
    child: std::sync::atomic::AtomicIsize,
    x: std::sync::atomic::AtomicI32,
    y: std::sync::atomic::AtomicI32,
    dpi: std::sync::atomic::AtomicU64,
}

#[cfg(windows)]
static STAGE: StageMetrics = StageMetrics {
    child: std::sync::atomic::AtomicIsize::new(0),
    x: std::sync::atomic::AtomicI32::new(0),
    y: std::sync::atomic::AtomicI32::new(0),
    dpi: std::sync::atomic::AtomicU64::new(0),
};

#[cfg(windows)]
impl StageMetrics {
    fn container(&self, hwnd: windows::Win32::Foundation::HWND) -> Option<windows::Win32::Foundation::HWND> {
        use windows::Win32::Foundation::HWND;
        use windows::Win32::UI::WindowsAndMessaging::FindWindowExW;
        use windows_core::w;
        let cached = self.child.load(Ordering::Relaxed);
        if cached != 0 {
            return Some(HWND(cached as *mut _));
        }
        let found = unsafe { FindWindowExW(Some(hwnd), None, w!("WRY_WEBVIEW"), None) }.ok()?;
        self.child.store(found.0 as isize, Ordering::Relaxed);
        Some(found)
    }

    fn refresh(&self, hwnd: windows::Win32::Foundation::HWND) {
        use windows::Win32::Foundation::RECT;
        use windows::Win32::UI::HiDpi::GetDpiForWindow;
        use windows::Win32::UI::WindowsAndMessaging::GetWindowRect;
        let origin = self.container(hwnd).unwrap_or(hwnd);
        let mut rect = RECT::default();
        if unsafe { GetWindowRect(origin, &mut rect) }.is_ok() {
            self.x.store(rect.left, Ordering::Relaxed);
            self.y.store(rect.top, Ordering::Relaxed);
        }
        let scale = f64::from(unsafe { GetDpiForWindow(hwnd) }.max(96)) / 96.0;
        self.dpi.store(scale.to_bits(), Ordering::Relaxed);
    }
}

#[cfg(windows)]
fn cursor_and_origin(window: &WebviewWindow) -> Option<CursorSample> {
    use windows::Win32::Foundation::POINT;
    use windows::Win32::UI::WindowsAndMessaging::GetCursorPos;
    let mut pt = POINT::default();
    unsafe { GetCursorPos(&mut pt) }.ok()?;
    if STAGE.dpi.load(Ordering::Relaxed) == 0 {
        STAGE.refresh(window.hwnd().ok()?);
    }
    Some((
        (pt.x, pt.y),
        (STAGE.x.load(Ordering::Relaxed), STAGE.y.load(Ordering::Relaxed)),
        f64::from_bits(STAGE.dpi.load(Ordering::Relaxed)),
    ))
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
pub fn feed_cursor(window: WebviewWindow) {
    thread::spawn(move || {
        let (mut last, mut still) = (None, 0u32);
        loop {
            if !cursor_wanted() {
                if let Ok(guard) = CURSOR_WAKE.0.lock() {
                    drop(CURSOR_WAKE.1.wait_while(guard, |()| !cursor_wanted()));
                }
                last = None;
                still = 0;
                continue;
            }
            thread::sleep(Duration::from_millis(cursor_poll_ms(still)));
            let Some((cursor, origin, scale)) = cursor_and_origin(&window) else {
                continue;
            };
            if last == Some((cursor, origin)) {
                still = still.saturating_add(1);
                continue;
            }
            last = Some((cursor, origin));
            still = 0;
            let (x, y) = to_local(cursor, origin, scale);
            let sink = window.state::<CursorSink>();
            if let Ok(guard) = sink.0.lock()
                && let Some(channel) = guard.as_ref()
            {
                let _ = channel.send([x as f32, y as f32]);
            }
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

#[cfg(windows)]
static STAGE_WINDOW: std::sync::OnceLock<WebviewWindow> = std::sync::OnceLock::new();

// Moves WRY_WEBVIEW to the stage's centred offset; returns whether the parent fits inside the fixed stage.
#[cfg(windows)]
fn centre_stage(hwnd: windows::Win32::Foundation::HWND) -> bool {
    use windows::Win32::Foundation::RECT;
    use windows::Win32::UI::WindowsAndMessaging::{
        GetClientRect, GetWindowRect, SWP_NOACTIVATE, SWP_NOSIZE, SWP_NOZORDER, SetWindowPos,
    };
    let Some(container) = STAGE.container(hwnd) else {
        return false;
    };
    let (mut client, mut crect) = (RECT::default(), RECT::default());
    if unsafe { GetClientRect(hwnd, &mut client) }.is_err() || unsafe { GetWindowRect(container, &mut crect) }.is_err()
    {
        return false;
    }
    let hwnd_w = client.right - client.left;
    let hwnd_h = client.bottom - client.top;
    let cw = crect.right - crect.left;
    let ch = crect.bottom - crect.top;
    if hwnd_w <= 0 || hwnd_h <= 0 || hwnd_w > cw || hwnd_h > ch {
        return false;
    }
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
    true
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
    use windows::Win32::Foundation::LRESULT;
    use windows::Win32::System::Power::POWERBROADCAST_SETTING;
    use windows::Win32::System::SystemServices::GUID_CONSOLE_DISPLAY_STATE;
    use windows::Win32::UI::Shell::{DefSubclassProc, RemoveWindowSubclass};
    use windows::Win32::UI::WindowsAndMessaging::{
        GWL_EXSTYLE, GetWindowLongW, IsWindowVisible, PBT_POWERSETTINGCHANGE, SIZE_MINIMIZED, WM_DESTROY,
        WM_DISPLAYCHANGE, WM_DPICHANGED, WM_MOVE, WM_POWERBROADCAST, WM_SIZE, WM_WINDOWPOSCHANGED, WS_EX_TOPMOST,
    };

    match msg {
        WM_SIZE if wparam.0 != SIZE_MINIMIZED as usize => {
            let handled = centre_stage(hwnd);
            STAGE.refresh(hwnd);
            if handled {
                return LRESULT(0);
            }
        }
        WM_MOVE => {
            STAGE.refresh(hwnd);
            crate::backdrop::notify_monitor_check(hwnd);
        }
        WM_DPICHANGED => {
            resize_stage(hwnd);
            centre_stage(hwnd);
            STAGE.refresh(hwnd);
            crate::backdrop::notify_monitor_check(hwnd);
        }
        WM_DISPLAYCHANGE => request_reassert(),
        WM_WINDOWPOSCHANGED => {
            let topmost = unsafe { GetWindowLongW(hwnd, GWL_EXSTYLE) } as u32 & WS_EX_TOPMOST.0 != 0;
            if !topmost && unsafe { IsWindowVisible(hwnd) }.as_bool() {
                request_reassert();
            }
        }
        WM_POWERBROADCAST if wparam.0 as u32 == PBT_POWERSETTINGCHANGE => {
            let setting = unsafe { &*(lparam.0 as *const POWERBROADCAST_SETTING) };
            if setting.PowerSetting == GUID_CONSOLE_DISPLAY_STATE && setting.DataLength >= 4 {
                // 0 off, 1 on, 2 dimmed.
                let on = unsafe { std::ptr::read_unaligned(setting.Data.as_ptr().cast::<u32>()) } != 0;
                DISPLAY_ON.store(on, Ordering::Relaxed);
                wake_cursor();
                if let Some(window) = STAGE_WINDOW.get() {
                    let _ = window.emit("display-power", on);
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
fn resize_stage(hwnd: windows::Win32::Foundation::HWND) {
    use windows::Win32::UI::HiDpi::GetDpiForWindow;
    use windows::Win32::UI::WindowsAndMessaging::{SWP_NOACTIVATE, SWP_NOZORDER, SetWindowPos};
    if let Some(container) = STAGE.container(hwnd) {
        let scale = f64::from(unsafe { GetDpiForWindow(hwnd) }.max(96)) / 96.0;
        let sw = (STAGE_W * scale).round() as i32;
        let sh = (STAGE_H * scale).round() as i32;
        let _ = unsafe { SetWindowPos(container, None, 0, 0, sw, sh, SWP_NOACTIVATE | SWP_NOZORDER) };
    }
}

#[cfg(windows)]
fn install_fixed_stage(window: &WebviewWindow) {
    use windows::Win32::Foundation::HANDLE;
    use windows::Win32::System::Power::RegisterPowerSettingNotification;
    use windows::Win32::System::SystemServices::GUID_CONSOLE_DISPLAY_STATE;
    use windows::Win32::UI::Shell::SetWindowSubclass;
    use windows::Win32::UI::WindowsAndMessaging::DEVICE_NOTIFY_WINDOW_HANDLE;
    let Ok(hwnd) = window.hwnd() else { return };
    resize_stage(hwnd);
    STAGE.refresh(hwnd);
    let _ = STAGE_WINDOW.set(window.clone());
    let _ = unsafe { SetWindowSubclass(hwnd, Some(stage_subclass_proc), STAGE_SUBCLASS_ID, 0) };
    let _ = unsafe {
        RegisterPowerSettingNotification(HANDLE(hwnd.0), &GUID_CONSOLE_DISPLAY_STATE, DEVICE_NOTIFY_WINDOW_HANDLE)
    };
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

// True when something moved or buried the window since the last placement; cheap enough to ask every poll.
#[cfg(windows)]
fn needs_reassert(window: &WebviewWindow, width: u32) -> bool {
    use windows::Win32::UI::WindowsAndMessaging::{GW_HWNDPREV, GWL_EXSTYLE, GetWindow, GetWindowLongW, WS_EX_TOPMOST};
    let (Ok(hwnd), Ok(Some(monitor)), Ok(at)) = (window.hwnd(), window.primary_monitor(), window.outer_position())
    else {
        return true;
    };
    let (origin, screen) = (monitor.position(), monitor.size());
    let topmost = unsafe { GetWindowLongW(hwnd, GWL_EXSTYLE) } as u32 & WS_EX_TOPMOST.0 != 0;
    let on_top = unsafe { GetWindow(hwnd, GW_HWNDPREV) }.is_err();
    at != top_center(origin.x, origin.y, screen.width, width) || !topmost || !on_top
}

#[cfg(not(windows))]
fn needs_reassert(_window: &WebviewWindow, _width: u32) -> bool {
    true
}

pub fn keep_on_top(window: WebviewWindow, hide_fullscreen: Arc<AtomicBool>) {
    thread::spawn(move || {
        let mut hidden = false;
        let mut last_check = std::time::Instant::now();
        loop {
            let forced = match TOPMOST_WAKE.0.lock() {
                Ok(guard) => TOPMOST_WAKE
                    .1
                    .wait_timeout_while(guard, POLL_EVERY, |pending| !*pending)
                    .map(|(mut pending, _)| std::mem::take(&mut *pending))
                    .unwrap_or(false),
                Err(_) => {
                    thread::sleep(POLL_EVERY);
                    false
                }
            };
            let want_hide = should_hide(notification_state(), hide_fullscreen.load(Ordering::Relaxed));
            if want_hide != hidden {
                hidden = want_hide;
                HIDDEN.store(hidden, Ordering::Relaxed);
                wake_cursor();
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
            if !hidden && (forced || last_check.elapsed() >= REASSERT_EVERY) {
                last_check = std::time::Instant::now();
                if let Ok(size) = window.outer_size()
                    && needs_reassert(&window, size.width)
                {
                    let _ = place(&window, size.width, None);
                }
            }
        }
    });
}
