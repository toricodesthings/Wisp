use std::sync::Mutex;
use tauri::ipc::Response;
use tauri::{App, State};

#[derive(Clone, serde::Serialize)]
#[serde(rename_all = "camelCase")]
pub struct MediaState {
    pub title: String,
    pub artist: String,
    pub album: String,
    pub source_app: String,
    pub source_label: String,
    pub playing: bool,
    pub can_seek: bool,
    pub position_ms: u64,
    pub duration_ms: u64,
    pub updated_at: u64,
    pub cover_id: u64,
    pub track_hash: u64,
}

pub struct MediaStore(pub Mutex<Option<Vec<u8>>>);

pub fn fraction(position_ms: u64, duration_ms: u64) -> f64 {
    if duration_ms == 0 {
        return 0.0;
    }
    (position_ms as f64 / duration_ms as f64).clamp(0.0, 1.0)
}

pub fn friendly_source(app_id: &str) -> &'static str {
    let lower = app_id.to_ascii_lowercase();
    if lower.contains("spotify") {
        "Spotify"
    } else if lower.contains("msedge") {
        "Edge"
    } else if lower.contains("chrome") {
        "Chrome"
    } else if lower.contains("firefox") {
        "Firefox"
    } else if lower.contains("applemusic") {
        "Apple Music"
    } else if lower.contains("vlc") {
        "VLC"
    } else {
        "Windows Media"
    }
}

pub fn track_hash(title: &str, artist: &str, duration_ms: u64) -> u64 {
    const OFFSET: u64 = 0xcbf2_9ce4_8422_2325;
    const PRIME: u64 = 0x0000_0100_0000_01b3;
    const JS_SAFE_MASK: u64 = 0x001f_ffff_ffff_ffff;

    let mut h = OFFSET;
    let mut feed = |bytes: &[u8]| {
        for &b in bytes {
            h ^= u64::from(b);
            h = h.wrapping_mul(PRIME);
        }
    };
    for b in title.trim().bytes() {
        feed(&[b.to_ascii_lowercase()]);
    }
    feed(&[0]);
    for b in artist.trim().bytes() {
        feed(&[b.to_ascii_lowercase()]);
    }
    feed(&[0]);
    feed(&(duration_ms / 1000).to_le_bytes());
    h & JS_SAFE_MASK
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
            crate::waveform::notify_media(crate::waveform::MediaHint::default());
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
        let album = props.AlbumTitle().map(|s| s.to_string()).unwrap_or_default();
        let source_app = session
            .SourceAppUserModelId()
            .map(|s| s.to_string())
            .unwrap_or_default();
        let source_label = super::friendly_source(&source_app).to_string();
        let playback_info = session.GetPlaybackInfo().ok();
        let playing = playback_info
            .as_ref()
            .and_then(|i| i.PlaybackStatus().ok())
            .map(|s| s == GlobalSystemMediaTransportControlsSessionPlaybackStatus::Playing)
            .unwrap_or(false);
        let can_seek = playback_info
            .as_ref()
            .and_then(|i| i.Controls().ok())
            .and_then(|c| c.IsPlaybackPositionEnabled().ok())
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
        let updated_at = now_ms();
        let hash = super::track_hash(&title, &artist, duration_ms);
        crate::waveform::notify_media(crate::waveform::MediaHint {
            playing,
            track_hash: hash,
            position_ms,
            duration_ms,
            updated_at_ms: updated_at,
            source_app: source_app.clone(),
        });
        let state = MediaState {
            title,
            artist,
            album,
            source_app,
            source_label,
            playing,
            can_seek,
            position_ms,
            duration_ms,
            updated_at,
            cover_id,
            track_hash: hash,
        };
        let _ = app.emit("media", Some(state));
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

    pub fn seek(position_ms: u64) -> Result<bool, String> {
        let manager = GlobalSystemMediaTransportControlsSessionManager::RequestAsync()
            .and_then(|a| a.join())
            .map_err(|e| e.to_string())?;
        let session = manager.GetCurrentSession().map_err(|e| e.to_string())?;
        let ticks = i64::try_from(position_ms).unwrap_or(i64::MAX).saturating_mul(10_000);
        session
            .TryChangePlaybackPositionAsync(ticks)
            .and_then(|a| a.join())
            .map_err(|e| e.to_string())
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

    pub fn seek(_position_ms: u64) -> Result<bool, String> {
        Ok(false)
    }
}

pub fn init(app: &App) {
    imp::init(app);
}

#[tauri::command]
pub fn media_control(action: String) -> Result<(), String> {
    imp::control(&action)
}

#[tauri::command]
pub fn media_seek(position_ms: u64) -> Result<bool, String> {
    imp::seek(position_ms)
}
