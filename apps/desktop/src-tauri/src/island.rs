use std::sync::{
    Arc, Mutex,
    atomic::{AtomicBool, Ordering},
};
use std::{thread, time::Duration};
use tauri::{App, Emitter, PhysicalPosition, PhysicalSize, State, WebviewUrl, WebviewWindow, WebviewWindowBuilder};

const REASSERT_EVERY: Duration = Duration::from_secs(2);
const CURSOR_EVERY: Duration = Duration::from_millis(33);

pub struct PreviousFocus(pub Mutex<Option<isize>>);
pub struct HideFullscreen(pub Arc<AtomicBool>);
pub struct OutsideWatch(pub Mutex<Option<u32>>);
pub struct FollowCursor(pub Arc<AtomicBool>);

type Point = (i32, i32);
type CursorSample = (Point, Point, f64);

#[cfg(windows)]
static WATCHED: Mutex<Option<WebviewWindow>> = Mutex::new(None);

pub fn top_center(screen_x: i32, screen_y: i32, screen_width: u32, width: u32) -> PhysicalPosition<i32> {
    PhysicalPosition::new(screen_x + (screen_width as i32 - width as i32) / 2, screen_y)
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
    let mut flags = SWP_ASYNCWINDOWPOS | SWP_NOACTIVATE;
    let (mut width, mut height) = (0, 0);
    match resize {
        Some(size) => (width, height) = (size.width as i32, size.height as i32),
        None => flags |= SWP_NOSIZE,
    }
    // One call so the island never shows off-centre mid-resize; tao also only re-applies HWND_TOPMOST when the flag flips.
    unsafe { SetWindowPos(window.hwnd()?, Some(HWND_TOPMOST), at.x, at.y, width, height, flags) }.ok();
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

#[tauri::command]
pub fn fit(window: WebviewWindow, width: f64, height: f64) -> tauri::Result<()> {
    let scale = window.scale_factor()?;
    let size = PhysicalSize::new((width * scale).round() as u32, (height * scale).round() as u32);
    place(&window, size.width, Some(size))?;
    window.show()
}

#[tauri::command]
pub fn focus(window: WebviewWindow, on: bool, previous: State<'_, PreviousFocus>) -> tauri::Result<()> {
    #[cfg(windows)]
    {
        use windows::Win32::Foundation::HWND;
        use windows::Win32::UI::WindowsAndMessaging::{GetForegroundWindow, SetForegroundWindow};
        if on {
            let fg = unsafe { GetForegroundWindow() };
            if !fg.0.is_null()
                && let Ok(mut guard) = previous.0.lock()
            {
                *guard = Some(fg.0 as isize);
            }
            window.set_focusable(true)?;
            window.set_focus()?;
        } else {
            window.set_focusable(false)?;
            if let Ok(mut guard) = previous.0.lock()
                && let Some(raw) = guard.take()
            {
                let _ = unsafe { SetForegroundWindow(HWND(raw as *mut _)) };
            }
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
        use windows::Win32::Foundation::{LPARAM, WPARAM};
        use windows::Win32::UI::WindowsAndMessaging::{PostThreadMessageW, WM_QUIT};
        let Ok(mut thread_id) = watch.0.lock() else {
            return;
        };
        if let Some(id) = thread_id.take() {
            let _ = unsafe { PostThreadMessageW(id, WM_QUIT, WPARAM(0), LPARAM(0)) };
        }
        if on {
            if let Ok(mut watched) = WATCHED.lock() {
                *watched = Some(window);
            }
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
    use windows::Win32::Foundation::RECT;
    use windows::Win32::UI::WindowsAndMessaging::{
        CallNextHookEx, GetWindowRect, MSLLHOOKSTRUCT, WM_LBUTTONDOWN, WM_MBUTTONDOWN, WM_RBUTTONDOWN,
    };
    if code >= 0
        && matches!(wparam.0 as u32, WM_LBUTTONDOWN | WM_RBUTTONDOWN | WM_MBUTTONDOWN)
        && let Ok(watched) = WATCHED.lock()
        && let Some(window) = watched.as_ref()
        && let Ok(hwnd) = window.hwnd()
    {
        let pt = unsafe { (*(lparam.0 as *const MSLLHOOKSTRUCT)).pt };
        let mut rect = RECT::default();
        if unsafe { GetWindowRect(hwnd, &mut rect) }.is_ok()
            && is_outside((rect.left, rect.top, rect.right, rect.bottom), pt.x, pt.y)
        {
            let _ = window.emit("outside", ());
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
    use windows::Win32::UI::WindowsAndMessaging::{GetCursorPos, GetWindowRect};
    let hwnd = window.hwnd().ok()?;
    let (mut pt, mut rect) = (POINT::default(), RECT::default());
    unsafe { GetCursorPos(&mut pt) }.ok()?;
    unsafe { GetWindowRect(hwnd, &mut rect) }.ok()?;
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
            if !on.load(Ordering::Relaxed) {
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

pub fn create(app: &App) -> tauri::Result<WebviewWindow> {
    WebviewWindowBuilder::new(app, "main", WebviewUrl::default())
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
        .resizable(cfg!(target_os = "linux"))
        .build()
}

pub fn keep_on_top(window: WebviewWindow, hide_fullscreen: Arc<AtomicBool>) {
    thread::spawn(move || {
        let mut hidden = false;
        loop {
            thread::sleep(REASSERT_EVERY);
            let want_hide = should_hide(notification_state(), hide_fullscreen.load(Ordering::Relaxed));
            if want_hide != hidden {
                hidden = want_hide;
                let _ = if hidden { window.hide() } else { window.show() };
                let _ = window.emit("fullscreen", hidden);
            }
            if !hidden && let Ok(size) = window.outer_size() {
                let _ = place(&window, size.width, None);
            }
        }
    });
}
