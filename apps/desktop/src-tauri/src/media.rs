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

#[derive(Default)]
pub struct MediaStore {
    pub cover: Mutex<Option<Vec<u8>>>,
    pub current: Mutex<Option<MediaState>>,
}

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
    } else if lower.contains("brave") {
        "Brave"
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
pub fn media_state(store: State<'_, MediaStore>) -> Option<MediaState> {
    store.current.lock().ok().and_then(|g| g.clone())
}

#[tauri::command]
pub fn media_cover(store: State<'_, MediaStore>) -> Response {
    let bytes = store.cover.lock().ok().and_then(|g| g.clone()).unwrap_or_default();
    Response::new(bytes)
}

#[cfg(windows)]
mod imp {
    use super::{MediaState, MediaStore};
    use std::sync::Mutex;
    use std::sync::OnceLock;
    use std::sync::atomic::{AtomicU64, Ordering};
    use tauri::{App, AppHandle, Emitter, Manager};
    use windows::Foundation::TypedEventHandler;
    use windows::Media::Control::{
        GlobalSystemMediaTransportControlsSession, GlobalSystemMediaTransportControlsSessionManager,
        GlobalSystemMediaTransportControlsSessionPlaybackStatus,
    };
    use windows::Storage::Streams::{Buffer, InputStreamOptions};

    static COVER_SEQ: AtomicU64 = AtomicU64::new(0);
    static LAST_COVER: AtomicU64 = AtomicU64::new(0);

    struct Wired {
        session: GlobalSystemMediaTransportControlsSession,
        tokens: [i64; 3],
    }

    static WIRED: Mutex<Option<Wired>> = Mutex::new(None);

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

    fn clear_media(app: &AppHandle) {
        if let Some(store) = app.try_state::<MediaStore>() {
            if let Ok(mut guard) = store.cover.lock() {
                *guard = None;
            }
            if let Ok(mut guard) = store.current.lock() {
                *guard = None;
            }
        }
        LAST_COVER.store(0, Ordering::Relaxed);
        crate::waveform::notify_media(crate::waveform::MediaHint::default());
        let _ = app.emit("media", Option::<MediaState>::None);
    }

    fn emit_current(app: &AppHandle, manager: &GlobalSystemMediaTransportControlsSessionManager, with_cover: bool) {
        let Ok(session) = manager.GetCurrentSession() else {
            clear_media(app);
            return;
        };
        let Ok(props) = session.TryGetMediaPropertiesAsync().and_then(|a| a.join()) else {
            return;
        };
        let title = props.Title().map(|s| s.to_string()).unwrap_or_default();
        if title.is_empty() {
            clear_media(app);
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
        let updated_at = crate::now_ms();
        let (position_ms, duration_ms) = session
            .GetTimelineProperties()
            .map(|t| {
                let start = t.StartTime().map(|d| (d.Duration / 10_000).max(0) as u64).unwrap_or(0);
                let raw_pos = t.Position().map(|d| (d.Duration / 10_000).max(0) as u64).unwrap_or(0);
                let raw_end = t.EndTime().map(|d| (d.Duration / 10_000).max(0) as u64).unwrap_or(0);
                let end = raw_end.saturating_sub(start);
                let mut pos = raw_pos.saturating_sub(start);
                if playing
                    && end > 0
                    && let Ok(lu) = t.LastUpdatedTime()
                {
                    const UNIX_EPOCH_TICKS: i64 = 116_444_736_000_000_000;
                    if lu.UniversalTime > UNIX_EPOCH_TICKS {
                        let lu_ms = ((lu.UniversalTime - UNIX_EPOCH_TICKS) / 10_000) as u64;
                        let drift = updated_at.saturating_sub(lu_ms);
                        if drift <= end {
                            pos = pos.saturating_add(drift).min(end);
                        }
                    }
                }
                (pos, end)
            })
            .unwrap_or((0, 0));

        let cover_id = if with_cover {
            let mut id = 0;
            if let Some(bytes) = read_thumbnail(&session)
                && let Some(store) = app.try_state::<MediaStore>()
                && let Ok(mut guard) = store.cover.lock()
            {
                *guard = Some(bytes);
                id = COVER_SEQ.fetch_add(1, Ordering::Relaxed) + 1;
            }
            LAST_COVER.store(id, Ordering::Relaxed);
            id
        } else {
            LAST_COVER.load(Ordering::Relaxed)
        };
        let base_hash = super::track_hash(&title, &artist, 0);
        let hash = if duration_ms == 0 {
            base_hash
        } else {
            super::track_hash(&title, &artist, duration_ms)
        };
        crate::waveform::notify_media(crate::waveform::MediaHint {
            playing,
            base_hash,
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
        if let Some(store) = app.try_state::<MediaStore>()
            && let Ok(mut guard) = store.current.lock()
        {
            *guard = Some(state.clone());
        }
        let _ = app.emit("media", Some(state));
    }

    fn wire_session(app: AppHandle, manager: GlobalSystemMediaTransportControlsSessionManager) {
        let Ok(mut wired) = WIRED.lock() else {
            return;
        };
        if let Some(old) = wired.take() {
            let _ = old.session.RemoveMediaPropertiesChanged(old.tokens[0]);
            let _ = old.session.RemovePlaybackInfoChanged(old.tokens[1]);
            let _ = old.session.RemoveTimelinePropertiesChanged(old.tokens[2]);
        }
        emit_current(&app, &manager, true);
        let Ok(session) = manager.GetCurrentSession() else {
            return;
        };
        let (a1, m1) = (app.clone(), manager.clone());
        let t1 = session.MediaPropertiesChanged(&TypedEventHandler::new(move |_, _| {
            emit_current(&a1, &m1, true);
            Ok(())
        }));
        let (a2, m2) = (app.clone(), manager.clone());
        let t2 = session.PlaybackInfoChanged(&TypedEventHandler::new(move |_, _| {
            emit_current(&a2, &m2, false);
            Ok(())
        }));
        let (a3, m3) = (app, manager);
        let t3 = session.TimelinePropertiesChanged(&TypedEventHandler::new(move |_, _| {
            emit_current(&a3, &m3, false);
            Ok(())
        }));
        if let (Ok(t1), Ok(t2), Ok(t3)) = (&t1, &t2, &t3) {
            *wired = Some(Wired {
                session,
                tokens: [*t1, *t2, *t3],
            });
            return;
        }
        if let Ok(t) = t1 {
            let _ = session.RemoveMediaPropertiesChanged(t);
        }
        if let Ok(t) = t2 {
            let _ = session.RemovePlaybackInfoChanged(t);
        }
        if let Ok(t) = t3 {
            let _ = session.RemoveTimelinePropertiesChanged(t);
        }
    }

    pub fn init(app: &App) {
        let handle = app.handle().clone();
        std::thread::spawn(move || {
            let Ok(manager) = GlobalSystemMediaTransportControlsSessionManager::RequestAsync().and_then(|a| a.join())
            else {
                let _ = handle.emit("media", Option::<MediaState>::None);
                return;
            };
            let _ = MANAGER.set(manager.clone());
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

    static MANAGER: OnceLock<GlobalSystemMediaTransportControlsSessionManager> = OnceLock::new();

    fn manager() -> Result<GlobalSystemMediaTransportControlsSessionManager, String> {
        if let Some(m) = MANAGER.get() {
            return Ok(m.clone());
        }
        let m = GlobalSystemMediaTransportControlsSessionManager::RequestAsync()
            .and_then(|a| a.join())
            .map_err(|e| e.to_string())?;
        Ok(MANAGER.get_or_init(|| m).clone())
    }

    pub fn control(action: &str) -> Result<(), String> {
        let session = manager()?.GetCurrentSession().map_err(|e| e.to_string())?;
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
        let session = manager()?.GetCurrentSession().map_err(|e| e.to_string())?;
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
pub async fn media_control(action: String) -> Result<(), String> {
    tauri::async_runtime::spawn_blocking(move || imp::control(&action))
        .await
        .map_err(|e| e.to_string())?
}

#[tauri::command]
pub async fn media_seek(position_ms: u64) -> Result<bool, String> {
    tauri::async_runtime::spawn_blocking(move || imp::seek(position_ms))
        .await
        .map_err(|e| e.to_string())?
}
