use std::sync::{Arc, Mutex, atomic::AtomicBool};
use tauri::Manager;

pub mod audio;
pub mod backdrop;
pub mod controls;
pub mod export;
pub mod finance;
pub mod http;
pub mod island;
pub mod location;
pub mod logging;
pub mod lyrics;
pub mod media;
pub mod mistwood;
pub mod network;
pub mod notes;
pub mod notices;
pub mod oauth;
pub mod power;
pub mod sensor_app;
pub mod sensors;
pub mod speedtest;
pub mod spotify;
pub mod system;
pub mod update;
pub mod waveform;

pub(crate) fn now_ms() -> u64 {
    std::time::SystemTime::now()
        .duration_since(std::time::UNIX_EPOCH)
        .map_or(0, |d| d.as_millis() as u64)
}

#[cfg(windows)]
pub(crate) use sensors::wide;

#[cfg(windows)]
pub(crate) fn scan_processes(mut visit: impl FnMut(&str, u32, u32) -> bool) {
    use windows::Win32::Foundation::CloseHandle;
    use windows::Win32::System::Diagnostics::ToolHelp::{
        CreateToolhelp32Snapshot, PROCESSENTRY32W, Process32FirstW, Process32NextW, TH32CS_SNAPPROCESS,
    };
    unsafe {
        let Ok(snap) = CreateToolhelp32Snapshot(TH32CS_SNAPPROCESS, 0) else {
            return;
        };
        let mut entry = PROCESSENTRY32W {
            dwSize: std::mem::size_of::<PROCESSENTRY32W>() as u32,
            ..Default::default()
        };
        if Process32FirstW(snap, &mut entry).is_ok() {
            loop {
                let len = entry
                    .szExeFile
                    .iter()
                    .position(|&c| c == 0)
                    .unwrap_or(entry.szExeFile.len());
                let name = String::from_utf16_lossy(&entry.szExeFile[..len]);
                if visit(&name, entry.th32ProcessID, entry.th32ParentProcessID) {
                    break;
                }
                if Process32NextW(snap, &mut entry).is_err() {
                    break;
                }
            }
        }
        let _ = CloseHandle(snap);
    }
}

#[cfg(windows)]
pub(crate) fn find_process(matches: impl Fn(&str) -> bool) -> Option<u32> {
    let mut found = None;
    scan_processes(|name, pid, _| {
        if matches(name) {
            found = Some(pid);
            true
        } else {
            false
        }
    });
    found
}

pub(crate) fn open_url(url: &str) -> Result<(), String> {
    #[cfg(windows)]
    {
        use windows::Win32::UI::Shell::ShellExecuteW;
        use windows::Win32::UI::WindowsAndMessaging::SW_SHOWNORMAL;
        use windows::core::{PCWSTR, w};
        let wide = wide(url);
        let result = unsafe { ShellExecuteW(None, w!("open"), PCWSTR(wide.as_ptr()), None, None, SW_SHOWNORMAL) };
        if result.0 as usize > 32 {
            Ok(())
        } else {
            tracing::warn!(scope = "runtime", url = %url, code = result.0 as usize, "ShellExecuteW failed to open url");
            Err("could not open the browser".into())
        }
    }
    #[cfg(not(windows))]
    std::process::Command::new("xdg-open")
        .arg(url)
        .spawn()
        .map(drop)
        .map_err(|e| {
            tracing::warn!(scope = "runtime", url = %url, err = %e, "xdg-open failed to open url");
            e.to_string()
        })
}

pub(crate) async fn open_url_async(url: String) -> Result<(), String> {
    tauri::async_runtime::spawn_blocking(move || open_url(&url))
        .await
        .map_err(|e| e.to_string())?
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    logging::init();
    let hide_fullscreen = Arc::new(AtomicBool::new(true));
    let hide_for_loop = hide_fullscreen.clone();
    tauri::Builder::default()
        .plugin(tauri_plugin_single_instance::init(|_, _, _| {}))
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_updater::Builder::new().build())
        .plugin(tauri_plugin_global_shortcut::Builder::new().build())
        .plugin(tauri_plugin_autostart::init(
            tauri_plugin_autostart::MacosLauncher::LaunchAgent,
            None,
        ))
        .manage(island::PreviousFocus(Mutex::new(None)))
        .manage(island::HideFullscreen(hide_fullscreen))
        .manage(island::OutsideWatch(Arc::new(Mutex::new(None))))
        .manage(island::TypingWatch(Arc::new(Mutex::new(None))))
        .manage(island::CursorSink(Mutex::new(None)))
        .manage(media::MediaStore::default())
        .manage(lyrics::LyricsCache::new())
        .manage(spotify::SpotifyState::default())
        .manage(mistwood::MistwoodState::default())
        .manage(finance::FinanceState::default())
        .manage(system::SystemState::default())
        .manage(speedtest::SpeedState::default())
        .manage(notes::NotesState::default())
        .manage(export::ExportState::default())
        .manage(update::Downloaded::default())
        .invoke_handler(tauri::generate_handler![
            island::fit,
            island::focus,
            island::set_hide_fullscreen,
            island::idle_seconds,
            island::watch_outside,
            island::watch_typing,
            island::follow_cursor,
            island::subscribe_cursor,
            power::report_use,
            controls::autostart,
            controls::quit,
            media::media_state,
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
            lyrics::fetch_lyrics,
            spotify::spotify_status,
            spotify::spotify_connect,
            spotify::spotify_reopen_browser,
            spotify::spotify_cancel_connect,
            spotify::spotify_open_dashboard,
            spotify::spotify_disconnect,
            spotify::spotify_sync_player,
            spotify::spotify_toggle_saved,
            spotify::spotify_transport,
            spotify::spotify_browse,
            spotify::spotify_playlist,
            spotify::spotify_search,
            mistwood::account_status,
            mistwood::account_connect,
            mistwood::account_reopen_browser,
            mistwood::account_cancel_connect,
            mistwood::account_refresh,
            mistwood::account_sign_out,
            mistwood::account_open,
            finance::finance_watch,
            finance::finance_retry,
            finance::finance_chart,
            finance::finance_search,
            finance::finance_btc_dominance,
            finance::finance_sentiment,
            finance::finance_news,
            finance::finance_open,
            system::watch_system,
            system::unwatch_system,
            system::watch_network_detail,
            system::power_mode,
            system::set_power_mode,
            system::open_task_manager,
            system::open_drive,
            system::open_network_settings,
            system::cpu_temperature,
            system::sensors_status,
            system::sensors_allow,
            system::sensors_remove,
            speedtest::speed_test,
            speedtest::cancel_speed_test,
            logging::log_history,
            logging::log_clear,
            notes::notes_load,
            notes::note_read,
            notes::note_save,
            notes::notes_index_save,
            notes::note_purge,
            notes::notes_search,
            export::export_note,
            update::update_check,
            update::update_download,
            update::update_apply,
            notices::notices_access,
            notices::notices_request,
            notices::notices_settings,
            notices::notices_watch,
            notices::notices_press,
            notices::notices_reply,
            notices::notices_hold,
            notices::notices_close,
            notices::notices_open,
            notices::notices_release,
            notices::notices_remove,
            notices::notices_test,
        ])
        .setup(move |app| {
            logging::attach_app(app.handle().clone());
            let window = island::create(app)?;
            island::feed_cursor(window.clone());
            let backdrop_state = backdrop::init(window.clone());
            app.manage(backdrop_state);
            island::keep_on_top(window, hide_for_loop);
            controls::tray(app)?;
            controls::hotkey(app);
            controls::autostart_on_first_run(app)?;
            let wf_state = waveform::init(app);
            app.manage(wf_state);
            let audio_handle = audio::init(app);
            app.manage(audio_handle);
            media::init(app);
            Ok(())
        })
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
