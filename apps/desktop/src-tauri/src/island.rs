use std::{thread, time::Duration};
use tauri::{App, LogicalSize, PhysicalPosition, WebviewUrl, WebviewWindow, WebviewWindowBuilder};

const REASSERT_EVERY: Duration = Duration::from_secs(2);

pub fn top_center(screen_x: i32, screen_y: i32, screen_width: u32, width: u32) -> PhysicalPosition<i32> {
    PhysicalPosition::new(screen_x + (screen_width as i32 - width as i32) / 2, screen_y)
}

fn place(window: &WebviewWindow, width: u32) -> tauri::Result<()> {
    let Some(monitor) = window.primary_monitor()? else {
        return Ok(());
    };
    let (origin, size) = (monitor.position(), monitor.size());
    window.set_position(top_center(origin.x, origin.y, size.width, width))?;
    raise(window)
}

#[cfg(windows)]
fn raise(window: &WebviewWindow) -> tauri::Result<()> {
    use windows::Win32::UI::WindowsAndMessaging::{
        HWND_TOPMOST, SWP_ASYNCWINDOWPOS, SWP_NOACTIVATE, SWP_NOMOVE, SWP_NOSIZE, SetWindowPos,
    };
    let flags = SWP_ASYNCWINDOWPOS | SWP_NOACTIVATE | SWP_NOMOVE | SWP_NOSIZE;
    // tao only re-applies HWND_TOPMOST when the flag flips, so a newer topmost window would stay above the island.
    unsafe { SetWindowPos(window.hwnd()?, Some(HWND_TOPMOST), 0, 0, 0, 0, flags) }.ok();
    Ok(())
}

#[cfg(not(windows))]
fn raise(window: &WebviewWindow) -> tauri::Result<()> {
    window.set_always_on_top(true)
}

#[tauri::command]
pub fn fit(window: WebviewWindow, width: f64, height: f64) -> tauri::Result<()> {
    window.set_size(LogicalSize::new(width, height))?;
    place(&window, (width * window.scale_factor()?).round() as u32)?;
    window.show()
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

pub fn keep_on_top(window: WebviewWindow) {
    thread::spawn(move || {
        loop {
            thread::sleep(REASSERT_EVERY);
            if let Ok(size) = window.outer_size() {
                let _ = place(&window, size.width);
            }
        }
    });
}
