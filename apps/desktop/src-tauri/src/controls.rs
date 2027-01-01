use std::sync::Mutex;
use tauri::menu::{CheckMenuItem, Menu, MenuItem};
use tauri::tray::{MouseButton, MouseButtonState, TrayIconBuilder, TrayIconEvent};
use tauri::{App, AppHandle, Emitter, Manager, Wry};
use tauri_plugin_autostart::ManagerExt;
use tauri_plugin_global_shortcut::{GlobalShortcutExt, ShortcutState};

pub const HOTKEY: &str = "Ctrl+Alt+Space";
pub const TOGGLE: &str = "toggle";

#[derive(Clone, serde::Serialize)]
pub struct TogglePayload {
    pub keyboard: bool,
}

pub struct AutostartItem(Mutex<Option<CheckMenuItem<Wry>>>);

fn toggle(app: &AppHandle) {
    // A suspended page would not hear the toggle; it reports its own state again once it acts on it.
    if crate::power::suspended()
        && let Some(window) = app.get_webview_window("main")
    {
        crate::power::update(&window, |s| s.in_use = true);
    }
    let _ = app.emit_to("main", TOGGLE, TogglePayload { keyboard: true });
}

fn set_autostart(app: &AppHandle, on: bool) -> bool {
    let launcher = app.autolaunch();
    let _ = if on { launcher.enable() } else { launcher.disable() };
    let actual = launcher.is_enabled().unwrap_or(false);
    if let Some(state) = app.try_state::<AutostartItem>()
        && let Ok(guard) = state.0.lock()
        && let Some(item) = guard.as_ref()
    {
        let _ = item.set_checked(actual);
    }
    actual
}

#[tauri::command]
pub fn autostart(app: AppHandle, enabled: Option<bool>) -> bool {
    match enabled {
        Some(on) => set_autostart(&app, on),
        None => app.autolaunch().is_enabled().unwrap_or(false),
    }
}

#[tauri::command]
pub fn quit(app: AppHandle) {
    if let Some(notes) = app.try_state::<crate::notes::NotesState>() {
        notes.wait_idle(std::time::Duration::from_secs(1));
    }
    crate::notices::stop();
    app.exit(0);
}

pub fn hotkey(app: &App) {
    let registered = app.global_shortcut().on_shortcut(HOTKEY, |app, _, event| {
        if event.state == ShortcutState::Pressed {
            toggle(app);
        }
    });
    // Another app may own the combination; the island and tray still open Wisp, so start anyway.
    if let Err(error) = registered {
        tracing::warn!(scope = "controls", hotkey = HOTKEY, err = %error, "hotkey unavailable");
    }
}

pub fn autostart_on_first_run(app: &App) -> tauri::Result<()> {
    if cfg!(debug_assertions) {
        return Ok(());
    }
    let marker = app.path().app_config_dir()?.join("first-run");
    if marker.exists() {
        return Ok(());
    }
    set_autostart(app.handle(), true);
    std::fs::create_dir_all(app.path().app_config_dir()?)?;
    std::fs::write(marker, "")?;
    Ok(())
}

pub fn tray(app: &App) -> tauri::Result<()> {
    let open = MenuItem::with_id(app, "open", "Open Wisp", true, Some(HOTKEY))?;
    let enabled = app.autolaunch().is_enabled().unwrap_or(false);
    let autostart = CheckMenuItem::with_id(app, "autostart", "Start with Windows", true, enabled, None::<&str>)?;
    app.manage(AutostartItem(Mutex::new(Some(autostart.clone()))));
    let quit = MenuItem::with_id(app, "quit", "Quit Wisp", true, None::<&str>)?;
    let mut tray = TrayIconBuilder::new()
        .tooltip("Wisp")
        .menu(&Menu::with_items(app, &[&open, &autostart, &quit])?)
        .show_menu_on_left_click(false)
        .on_menu_event(move |app, event| match event.id().as_ref() {
            "open" => toggle(app),
            "autostart" => {
                let current = app.autolaunch().is_enabled().unwrap_or(false);
                set_autostart(app, !current);
            }
            "quit" => self::quit(app.clone()),
            _ => {}
        })
        .on_tray_icon_event(|tray, event| {
            if let TrayIconEvent::Click {
                button: MouseButton::Left,
                button_state: MouseButtonState::Up,
                ..
            } = event
            {
                toggle(tray.app_handle());
            }
        });
    if let Some(icon) = app.default_window_icon() {
        tray = tray.icon(icon.clone());
    }
    tray.build(app)?;
    Ok(())
}
