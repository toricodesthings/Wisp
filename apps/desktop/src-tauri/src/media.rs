use std::sync::Mutex;
use tauri::ipc::Response;
use tauri::{App, State};

#[derive(Clone, serde::Serialize)]
#[serde(rename_all = "camelCase")]
pub struct MediaState {
    pub title: String,
    pub artist: String,
    pub playing: bool,
    pub position_ms: u64,
    pub duration_ms: u64,
    pub updated_at: u64,
    pub cover_id: u64,
}

pub struct MediaStore(pub Mutex<Option<Vec<u8>>>);

pub fn fraction(position_ms: u64, duration_ms: u64) -> f64 {
    if duration_ms == 0 {
        return 0.0;
    }
    (position_ms as f64 / duration_ms as f64).clamp(0.0, 1.0)
}

#[tauri::command]
pub fn media_cover(store: State<'_, MediaStore>) -> Response {
    let bytes = store.0.lock().ok().and_then(|g| g.clone()).unwrap_or_default();
    Response::new(bytes)
}

#[cfg(windows)]
mod imp {
    use super::{MediaState, MediaStore};
    use std::sync::atomic::{AtomicU64, Ordering};
    use std::time::{SystemTime, UNIX_EPOCH};
    use tauri::{App, AppHandle, Emitter, Manager};
    use windows::Foundation::TypedEventHandler;
    use windows::Media::Control::{
        GlobalSystemMediaTransportControlsSession, GlobalSystemMediaTransportControlsSessionManager,
        GlobalSystemMediaTransportControlsSessionPlaybackStatus,
    };
    use windows::Storage::Streams::{Buffer, InputStreamOptions};

    static COVER_SEQ: AtomicU64 = AtomicU64::new(0);

    fn now_ms() -> u64 {
        SystemTime::now()
            .duration_since(UNIX_EPOCH)
            .map(|d| d.as_millis() as u64)
            .unwrap_or(0)
    }

    fn read_thumbnail(session: &GlobalSystemMediaTransportControlsSession) -> Option<Vec<u8>> {
        let props = session.TryGetMediaPropertiesAsync().ok()?.join().ok()?;
        let thumb = props.Thumbnail().ok()?;
        let stream = thumb.OpenReadAsync().ok()?.join().ok()?;
        let size = stream.Size().ok()? as u32;
        if size == 0 || size > 4 * 1024 * 1024 {
            return None;
        }
        let buf = Buffer::Create(size).ok()?;
        let read = stream
            .ReadAsync(&buf, size, InputStreamOptions::ReadAhead)
            .ok()?
            .join()
            .ok()?;
        let len = read.Length().ok()? as usize;
        let reader = windows::Storage::Streams::DataReader::FromBuffer(&read).ok()?;
        let mut out = vec![0u8; len];
        reader.ReadBytes(&mut out).ok()?;
        Some(out)
    }

    fn emit_current(app: &AppHandle, manager: &GlobalSystemMediaTransportControlsSessionManager) {
        let Ok(session) = manager.GetCurrentSession() else {
            if let Some(store) = app.try_state::<MediaStore>()
                && let Ok(mut guard) = store.0.lock()
            {
                *guard = None;
            }
            let _ = app.emit("media", Option::<MediaState>::None);
            return;
        };
        let Ok(props) = session.TryGetMediaPropertiesAsync().and_then(|a| a.join()) else {
            return;
        };
        let title = props.Title().map(|s| s.to_string()).unwrap_or_default();
        if title.is_empty() {
            let _ = app.emit("media", Option::<MediaState>::None);
            return;
        }
        let artist = props.Artist().map(|s| s.to_string()).unwrap_or_default();
        let playing = session
            .GetPlaybackInfo()
            .and_then(|i| i.PlaybackStatus())
            .map(|s| s == GlobalSystemMediaTransportControlsSessionPlaybackStatus::Playing)
            .unwrap_or(false);
        let (position_ms, duration_ms) = session
            .GetTimelineProperties()
            .map(|t| {
                let pos = t.Position().map(|d| (d.Duration / 10_000).max(0) as u64).unwrap_or(0);
                let end = t.EndTime().map(|d| (d.Duration / 10_000).max(0) as u64).unwrap_or(0);
                (pos, end)
            })
            .unwrap_or((0, 0));

        let mut cover_id = 0;
        if let Some(bytes) = read_thumbnail(&session)
            && let Some(store) = app.try_state::<MediaStore>()
            && let Ok(mut guard) = store.0.lock()
        {
            *guard = Some(bytes);
            cover_id = COVER_SEQ.fetch_add(1, Ordering::Relaxed) + 1;
        }
        let _ = app.emit(
            "media",
            Some(MediaState {
                title,
                artist,
                playing,
                position_ms,
                duration_ms,
                updated_at: now_ms(),
                cover_id,
            }),
        );
    }

    fn wire_session(app: AppHandle, manager: GlobalSystemMediaTransportControlsSessionManager) {
        emit_current(&app, &manager);
        let Ok(session) = manager.GetCurrentSession() else {
            return;
        };
        let (a1, m1) = (app.clone(), manager.clone());
        let _ = session.MediaPropertiesChanged(&TypedEventHandler::new(move |_, _| {
            emit_current(&a1, &m1);
            Ok(())
        }));
        let (a2, m2) = (app.clone(), manager.clone());
        let _ = session.PlaybackInfoChanged(&TypedEventHandler::new(move |_, _| {
            emit_current(&a2, &m2);
            Ok(())
        }));
        let (a3, m3) = (app, manager);
        let _ = session.TimelinePropertiesChanged(&TypedEventHandler::new(move |_, _| {
            emit_current(&a3, &m3);
            Ok(())
        }));
    }

    pub fn init(app: &App) {
        let handle = app.handle().clone();
        std::thread::spawn(move || {
            let Ok(manager) = GlobalSystemMediaTransportControlsSessionManager::RequestAsync().and_then(|a| a.join())
            else {
                let _ = handle.emit("media", Option::<MediaState>::None);
                return;
            };
            wire_session(handle.clone(), manager.clone());
            let (h, m) = (handle.clone(), manager.clone());
            let _ = manager.CurrentSessionChanged(&TypedEventHandler::new(move |_, _| {
                wire_session(h.clone(), m.clone());
                Ok(())
            }));
            loop {
                std::thread::sleep(std::time::Duration::from_secs(3600));
            }
        });
    }

    pub fn control(action: &str) -> Result<(), String> {
        let manager = GlobalSystemMediaTransportControlsSessionManager::RequestAsync()
            .and_then(|a| a.join())
            .map_err(|e| e.to_string())?;
        let session = manager.GetCurrentSession().map_err(|e| e.to_string())?;
        match action {
            "previous" => {
                let _ = session.TrySkipPreviousAsync().and_then(|a| a.join());
            }
            "toggle" => {
                let _ = session.TryTogglePlayPauseAsync().and_then(|a| a.join());
            }
            "next" => {
                let _ = session.TrySkipNextAsync().and_then(|a| a.join());
            }
            _ => return Err(format!("unknown media action: {action}")),
        }
        Ok(())
    }
}

#[cfg(not(windows))]
mod imp {
    use super::MediaState;
    use tauri::{App, Emitter};

    pub fn init(app: &App) {
        let _ = app.emit("media", Option::<MediaState>::None);
    }

    pub fn control(_action: &str) -> Result<(), String> {
        Ok(())
    }
}

pub fn init(app: &App) {
    imp::init(app);
}

#[tauri::command]
pub fn media_control(action: String) -> Result<(), String> {
    imp::control(&action)
}
