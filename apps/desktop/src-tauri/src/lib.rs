use std::sync::{Arc, Mutex, atomic::AtomicBool};
use tauri::Manager;

pub mod audio;
pub mod backdrop;
pub mod controls;
pub mod island;
pub mod location;
pub mod media;
pub mod waveform;

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    let hide_fullscreen = Arc::new(AtomicBool::new(true));
    let hide_for_loop = hide_fullscreen.clone();
    let follow = Arc::new(AtomicBool::new(true));
    let follow_for_feed = follow.clone();
    tauri::Builder::default()
        .plugin(tauri_plugin_single_instance::init(|_, _, _| {}))
        .plugin(tauri_plugin_global_shortcut::Builder::new().build())
        .plugin(tauri_plugin_autostart::init(
            tauri_plugin_autostart::MacosLauncher::LaunchAgent,
            None,
        ))
        .manage(island::PreviousFocus(Mutex::new(None)))
        .manage(island::HideFullscreen(hide_fullscreen))
        .manage(island::OutsideWatch(Mutex::new(None)))
        .manage(island::FollowCursor(follow))
        .manage(media::MediaStore(Mutex::new(None)))
        .invoke_handler(tauri::generate_handler![
            island::fit,
            island::focus,
            island::set_hide_fullscreen,
            island::idle_seconds,
            island::watch_outside,
            island::follow_cursor,
            controls::autostart,
            controls::quit,
            media::media_cover,
            media::media_control,
            media::media_seek,
            waveform::track_waveform,
            waveform::watch_audio_levels,
            waveform::unwatch_audio_levels,
            audio::sound_state,
            audio::set_output,
            audio::set_volume,
            audio::set_mute,
            backdrop::backdrop_state,
            backdrop::backdrop_update,
            location::locate,
        ])
        .setup(move |app| {
            let window = island::create(app)?;
            island::feed_cursor(window.clone(), follow_for_feed);
            let backdrop_state = backdrop::init(window.clone());
            app.manage(backdrop_state);
            island::keep_on_top(window, hide_for_loop);
            controls::tray(app)?;
            controls::hotkey(app);
            controls::autostart_on_first_run(app)?;
            media::init(app);
            let audio_handle = audio::init(app);
            app.manage(audio_handle);
            let wf_state = waveform::init(app);
            app.manage(wf_state);
            Ok(())
        })
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
