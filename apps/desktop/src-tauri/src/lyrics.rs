use serde::{Deserialize, Serialize};
use std::future::Future;
use std::path::PathBuf;
use std::sync::{
    Arc, Mutex, OnceLock,
    atomic::{AtomicU64, Ordering},
};
use std::time::{Duration, SystemTime, UNIX_EPOCH};
use tauri::Manager;

const CACHE_CAP: usize = 500;
const HIT_TTL_MS: u64 = 30 * 24 * 3_600_000;
const MISS_TTL_MS: u64 = 24 * 3_600_000;
const NOISE: [&str; 14] = [
    "remaster", "deluxe", "feat", "ft.", "official", "video", "lyric", "audio", "version", "edit", "mono", "stereo",
    "single", "live",
];

#[derive(Clone, Copy, Serialize, Deserialize, PartialEq, Eq, Debug)]
#[serde(rename_all = "lowercase")]
pub enum Kind {
    Synced,
    Instrumental,
    Plain,
    None,
}

#[derive(Clone, Serialize, Deserialize, PartialEq, Eq, Debug)]
pub struct LyricsPayload {
    pub kind: Kind,
    pub text: String,
}

impl LyricsPayload {
    fn none() -> Self {
        Self {
            kind: Kind::None,
            text: String::new(),
        }
    }
}

/// Lyrics outcome of a provider; `Err(())` means the lookup was inconclusive and must not be cached.
pub type Lookup = Result<LyricsPayload, ()>;

#[derive(Clone, Serialize, Deserialize)]
pub struct CacheEntry {
    key: String,
    payload: LyricsPayload,
    at: u64,
}

const SAVE_DEBOUNCE: Duration = Duration::from_secs(2);

#[derive(Default)]
pub struct LyricsCache {
    entries: Arc<Mutex<Option<Vec<CacheEntry>>>>,
    path: OnceLock<PathBuf>,
    flight: crate::http::Singleflight<String, Lookup>,
    save_gen: Arc<AtomicU64>,
}

impl LyricsCache {
    pub fn new() -> Self {
        Self::default()
    }

    #[allow(clippy::result_unit_err)]
    /// Cache hit, else one shared run of `load` for every concurrent caller of the same key.
    pub async fn get_or_fetch(&self, key: String, load: impl Future<Output = Lookup>) -> Lookup {
        let work = async {
            if let Some(hit) = self.cached(&key) {
                return Ok(hit);
            }
            let payload = load.await?;
            if let Ok(mut guard) = self.entries.lock() {
                cache_put(
                    guard.get_or_insert_with(Vec::new),
                    key.clone(),
                    payload.clone(),
                    now_ms(),
                );
            }
            self.schedule_save();
            Ok(payload)
        };
        self.flight.run(key.clone(), work).await
    }

    fn cached(&self, key: &str) -> Option<LyricsPayload> {
        let mut guard = self.entries.lock().ok()?;
        let entries = guard.get_or_insert_with(|| {
            self.path
                .get()
                .and_then(|p| std::fs::read(p).ok())
                .and_then(|b| serde_json::from_slice(&b).ok())
                .unwrap_or_default()
        });
        cache_get(entries, key, now_ms())
    }

    // Rapid skips bump the generation, so only the last one writes the file.
    fn schedule_save(&self) {
        let Some(path) = self.path.get().cloned() else {
            return;
        };
        let generation = self.save_gen.fetch_add(1, Ordering::Relaxed) + 1;
        let (gen_now, entries) = (self.save_gen.clone(), self.entries.clone());
        tauri::async_runtime::spawn(async move {
            tokio::time::sleep(SAVE_DEBOUNCE).await;
            if gen_now.load(Ordering::Relaxed) != generation {
                return;
            }
            let _ = tauri::async_runtime::spawn_blocking(move || {
                let bytes = entries
                    .lock()
                    .ok()
                    .and_then(|g| g.as_ref().and_then(|e| serde_json::to_vec(e).ok()));
                if let Some(bytes) = bytes {
                    if let Some(dir) = path.parent() {
                        let _ = std::fs::create_dir_all(dir);
                    }
                    let _ = std::fs::write(&path, bytes);
                }
            })
            .await;
        });
    }
}

fn timed(req: reqwest::RequestBuilder) -> reqwest::RequestBuilder {
    req.header(
        reqwest::header::USER_AGENT,
        concat!(
            "Wisp/",
            env!("CARGO_PKG_VERSION"),
            " (https://github.com/toricodesthings/Wisp)"
        ),
    )
    .timeout(Duration::from_secs(5))
}

static LRCLIB_BLOCKED_UNTIL: AtomicU64 = AtomicU64::new(0);

fn now_ms() -> u64 {
    SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .map_or(0, |d| d.as_millis() as u64)
}

pub fn normalize(text: &str) -> String {
    text.chars()
        .filter(|c| c.is_alphanumeric())
        .flat_map(char::to_lowercase)
        .collect()
}

fn is_noise(text: &str) -> bool {
    let lower = text.to_lowercase();
    NOISE.iter().any(|n| lower.contains(n))
}

fn strip_groups(text: &str) -> String {
    let mut out = String::new();
    let mut group = String::new();
    let mut close = None;
    for c in text.chars() {
        match (close, c) {
            (None, '(') => close = Some(')'),
            (None, '[') => close = Some(']'),
            (None, _) => out.push(c),
            (Some(end), _) if c == end => {
                if !is_noise(&group) {
                    out.push(if end == ')' { '(' } else { '[' });
                    out.push_str(&group);
                    out.push(end);
                }
                group.clear();
                close = None;
            }
            (Some(_), _) => group.push(c),
        }
    }
    if close.is_some() {
        out.push_str(&group);
    }
    out
}

/// Strips edition noise from `title`, drops YouTube's "- Topic" artist suffix and keeps the primary artist.
pub fn clean_track_query(title: &str, artist: &str, album: &str) -> (String, String, String) {
    let mut title = strip_groups(title);
    if let Some((head, tail)) = title.split_once(" - ")
        && is_noise(tail)
    {
        title = head.to_string();
    }
    let artist = artist.trim_end_matches(" - Topic");
    let primary = artist.split([',', '&']).next().unwrap_or(artist);
    let squash = |s: &str| s.split_whitespace().collect::<Vec<_>>().join(" ");
    (squash(&title), squash(primary), squash(&strip_groups(album)))
}

fn lrc_tag(line: &str) -> Option<(&str, &str)> {
    let rest = line.strip_prefix('[')?;
    let (tag, text) = rest.split_once(']')?;
    tag.starts_with(|c: char| c.is_ascii_digit())
        .then_some((tag, text.trim()))
}

fn is_credit(text: &str) -> bool {
    text.is_empty()
        || text
            .split_once([':', '：'])
            .is_some_and(|(label, _)| label.chars().count() <= 12)
}

/// Drops the leading credit lines ("作词 : …", "Lyrics by: …", "{title} - {artist}") before the first real lyric.
pub fn strip_credits(lrc: &str, title: &str, artist: &str) -> String {
    let heading = normalize(&format!("{title} - {artist}"));
    let mut leading = true;
    let mut out = Vec::new();
    for line in lrc.lines() {
        if leading {
            match lrc_tag(line) {
                Some((_, text)) if is_credit(text) || normalize(text) == heading => continue,
                Some(_) => leading = false,
                None => {}
            }
        }
        out.push(line);
    }
    out.join("\n")
}

fn count_timestamps(lrc: &str) -> usize {
    lrc.lines()
        .filter(|l| lrc_tag(l).is_some_and(|(_, text)| !text.is_empty()))
        .count()
}

#[derive(Deserialize)]
pub struct NeteaseArtist {
    pub name: String,
}

#[derive(Deserialize)]
pub struct NeteaseSong {
    pub id: u64,
    pub name: String,
    #[serde(default)]
    pub artists: Vec<NeteaseArtist>,
    #[serde(default)]
    pub duration: u64,
}

/// Picks the song id (never the album id) whose title, artist, and duration match.
pub fn pick_netease(songs: &[NeteaseSong], title: &str, artist: &str, duration_ms: Option<u64>) -> Option<u64> {
    let want_title = normalize(title);
    let want_artist = normalize(artist);
    songs
        .iter()
        .find(|s| {
            normalize(&s.name) == want_title
                && duration_ms.is_none_or(|d| s.duration.abs_diff(d) <= 3500)
                && (want_artist.is_empty()
                    || s.artists.iter().any(|a| {
                        let got = normalize(&a.name);
                        !got.is_empty() && (got.contains(&want_artist) || want_artist.contains(&got))
                    }))
        })
        .map(|s| s.id)
}

#[derive(Deserialize, Default, Clone)]
#[serde(rename_all = "camelCase", default)]
pub struct Lrclib {
    pub track_name: String,
    pub artist_name: String,
    pub duration: f64,
    pub instrumental: bool,
    pub plain_lyrics: Option<String>,
    pub synced_lyrics: Option<String>,
}

impl Lrclib {
    fn payload(&self) -> LyricsPayload {
        match (&self.synced_lyrics, &self.plain_lyrics) {
            (Some(text), _) if !text.trim().is_empty() => LyricsPayload {
                kind: Kind::Synced,
                text: text.clone(),
            },
            _ if self.instrumental => LyricsPayload {
                kind: Kind::Instrumental,
                text: String::new(),
            },
            (_, Some(text)) if !text.trim().is_empty() => LyricsPayload {
                kind: Kind::Plain,
                text: text.clone(),
            },
            _ => LyricsPayload::none(),
        }
    }
}

/// Best search candidate: title and artist match, synced lyrics only within 4 s of the playing duration.
pub fn pick_lrclib(cands: &[Lrclib], title: &str, artist: &str, duration_s: Option<f64>) -> Option<LyricsPayload> {
    let (t, a) = (normalize(title), normalize(artist));
    let close = |c: &Lrclib| duration_s.is_none_or(|d| (c.duration - d).abs() <= 4.0);
    let mut best: Option<LyricsPayload> = None;
    for c in cands
        .iter()
        .filter(|c| normalize(&c.track_name) == t && normalize(&c.artist_name).contains(&a))
    {
        let mut p = c.payload();
        if p.kind == Kind::Synced && !close(c) {
            p = LyricsPayload::none();
        }
        if rank(p.kind) > best.as_ref().map_or(0, |b| rank(b.kind)) {
            best = Some(p);
        }
    }
    best
}

fn rank(kind: Kind) -> u8 {
    match kind {
        Kind::Synced => 4,
        Kind::Instrumental => 3,
        Kind::Plain => 2,
        Kind::None => 1,
    }
}

/// A later provider's answer replaces the held one only when it ranks higher.
pub fn better(held: LyricsPayload, found: LyricsPayload) -> LyricsPayload {
    if rank(found.kind) > rank(held.kind) {
        found
    } else {
        held
    }
}

fn settled(p: &LyricsPayload) -> bool {
    matches!(p.kind, Kind::Synced | Kind::Instrumental)
}

fn cache_key(title: &str, artist: &str, duration_ms: Option<u64>) -> String {
    format!(
        "{}|{}|{}",
        normalize(title),
        normalize(artist),
        duration_ms.unwrap_or(0) / 1000
    )
}

pub fn cache_get(entries: &[CacheEntry], key: &str, now: u64) -> Option<LyricsPayload> {
    let e = entries.iter().find(|e| e.key == key)?;
    let ttl = if e.payload.kind == Kind::None {
        MISS_TTL_MS
    } else {
        HIT_TTL_MS
    };
    (now.saturating_sub(e.at) < ttl).then(|| e.payload.clone())
}

pub fn cache_put(entries: &mut Vec<CacheEntry>, key: String, payload: LyricsPayload, now: u64) {
    entries.retain(|e| e.key != key);
    entries.push(CacheEntry { key, payload, at: now });
    if entries.len() > CACHE_CAP {
        entries.remove(0);
    }
}

fn definitive(status: reqwest::StatusCode) -> bool {
    status.is_success() || status == reqwest::StatusCode::NOT_FOUND
}

async fn lrclib(c: &reqwest::Client, title: &str, artist: &str, album: &str, duration_ms: Option<u64>) -> Lookup {
    if now_ms() < LRCLIB_BLOCKED_UNTIL.load(Ordering::Relaxed) {
        return Err(());
    }
    let seconds = duration_ms.map(|d| d / 1000);
    let mut exact = vec![("track_name", title.to_string()), ("artist_name", artist.to_string())];
    if !album.is_empty() {
        exact.push(("album_name", album.to_string()));
    }
    if let Some(s) = seconds {
        exact.push(("duration", s.to_string()));
    }
    let mut held = LyricsPayload::none();
    let guard = |r: &reqwest::Response| -> Result<(), ()> {
        if r.status() == reqwest::StatusCode::TOO_MANY_REQUESTS {
            let wait = r
                .headers()
                .get("retry-after")
                .and_then(|v| v.to_str().ok())
                .and_then(|v| v.parse().ok())
                .unwrap_or(30u64);
            tracing::warn!(
                scope = "lyrics",
                service = "lrclib",
                blocked_s = wait,
                "lrclib rate limited"
            );
            LRCLIB_BLOCKED_UNTIL.store(now_ms() + wait * 1000, Ordering::Relaxed);
        }
        if definitive(r.status()) { Ok(()) } else { Err(()) }
    };
    let get_url = "https://lrclib.net/api/get";
    let started = std::time::Instant::now();
    let r = match timed(c.get(get_url).query(&exact)).send().await {
        Ok(r) => r,
        Err(e) => {
            let err_str = e.to_string();
            crate::logging::http_done(
                "lyrics",
                "lrclib",
                "GET",
                get_url,
                Err(&err_str),
                started.elapsed().as_millis() as u64,
            );
            return Err(());
        }
    };
    crate::logging::http_done(
        "lyrics",
        "lrclib",
        "GET",
        get_url,
        Ok(r.status().as_u16()),
        started.elapsed().as_millis() as u64,
    );
    guard(&r)?;
    if r.status().is_success() {
        let p = match r.json::<Lrclib>().await {
            Ok(v) => v.payload(),
            Err(e) => {
                tracing::warn!(scope = "lyrics", service = "lrclib", err = %e, "lrclib /api/get json parse failed");
                return Err(());
            }
        };
        if settled(&p) {
            return Ok(p);
        }
        held = better(held, p);
    }
    let search_url = "https://lrclib.net/api/search";
    let started = std::time::Instant::now();
    let r = match timed(
        c.get(search_url)
            .query(&[("track_name", title), ("artist_name", artist)]),
    )
    .send()
    .await
    {
        Ok(r) => r,
        Err(e) => {
            let err_str = e.to_string();
            crate::logging::http_done(
                "lyrics",
                "lrclib",
                "GET",
                search_url,
                Err(&err_str),
                started.elapsed().as_millis() as u64,
            );
            return Err(());
        }
    };
    crate::logging::http_done(
        "lyrics",
        "lrclib",
        "GET",
        search_url,
        Ok(r.status().as_u16()),
        started.elapsed().as_millis() as u64,
    );
    guard(&r)?;
    if r.status().is_success() {
        let cands = match r.json::<Vec<Lrclib>>().await {
            Ok(v) => v,
            Err(e) => {
                tracing::warn!(scope = "lyrics", service = "lrclib", err = %e, "lrclib /api/search json parse failed");
                return Err(());
            }
        };
        if let Some(p) = pick_lrclib(&cands, title, artist, seconds.map(|s| s as f64)) {
            held = better(held, p);
        }
    }
    Ok(held)
}

#[derive(Deserialize)]
struct NeteaseSearch {
    result: Option<NeteaseResult>,
}

#[derive(Deserialize)]
struct NeteaseResult {
    #[serde(default)]
    songs: Vec<NeteaseSong>,
}

#[derive(Deserialize)]
struct NeteaseLyric {
    lrc: Option<NeteaseLrc>,
    #[serde(default)]
    nolyric: bool,
    #[serde(default)]
    uncollected: bool,
}

#[derive(Deserialize)]
struct NeteaseLrc {
    lyric: Option<String>,
}

async fn netease(c: &reqwest::Client, title: &str, artist: &str, duration_ms: Option<u64>) -> Lookup {
    let search_url = "https://music.163.com/api/search/get";
    let started = std::time::Instant::now();
    let r = match timed(c.post(search_url).form(&[
        ("s", format!("{title} {artist}")),
        ("type", "1".into()),
        ("offset", "0".into()),
        ("limit", "5".into()),
    ]))
    .send()
    .await
    {
        Ok(r) => r,
        Err(e) => {
            let err_str = e.to_string();
            crate::logging::http_done(
                "lyrics",
                "netease",
                "POST",
                search_url,
                Err(&err_str),
                started.elapsed().as_millis() as u64,
            );
            return Err(());
        }
    };
    crate::logging::http_done(
        "lyrics",
        "netease",
        "POST",
        search_url,
        Ok(r.status().as_u16()),
        started.elapsed().as_millis() as u64,
    );
    if !r.status().is_success() {
        return Err(());
    }
    let songs = match r.json::<NeteaseSearch>().await {
        Ok(v) => v.result.map(|r| r.songs).unwrap_or_default(),
        Err(e) => {
            tracing::warn!(scope = "lyrics", service = "netease", err = %e, "netease search json parse failed");
            return Err(());
        }
    };
    let Some(id) = pick_netease(&songs, title, artist, duration_ms) else {
        return Ok(LyricsPayload::none());
    };
    let lyric_url = "https://music.163.com/api/song/lyric";
    let started = std::time::Instant::now();
    let r = match timed(
        c.get(lyric_url)
            .query(&[("id", id.to_string()), ("lv", "1".into()), ("tv", "-1".into())]),
    )
    .send()
    .await
    {
        Ok(r) => r,
        Err(e) => {
            let err_str = e.to_string();
            crate::logging::http_done(
                "lyrics",
                "netease",
                "GET",
                lyric_url,
                Err(&err_str),
                started.elapsed().as_millis() as u64,
            );
            return Err(());
        }
    };
    crate::logging::http_done(
        "lyrics",
        "netease",
        "GET",
        lyric_url,
        Ok(r.status().as_u16()),
        started.elapsed().as_millis() as u64,
    );
    if !r.status().is_success() {
        return Err(());
    }
    let body = match r.json::<NeteaseLyric>().await {
        Ok(v) => v,
        Err(e) => {
            tracing::warn!(scope = "lyrics", service = "netease", err = %e, "netease lyric json parse failed");
            return Err(());
        }
    };
    let raw = body.lrc.and_then(|l| l.lyric).unwrap_or_default();
    if body.nolyric || body.uncollected || raw.trim().is_empty() {
        return Ok(LyricsPayload::none());
    }
    let text = strip_credits(&raw, title, artist);
    Ok(if count_timestamps(&text) >= 3 {
        LyricsPayload {
            kind: Kind::Synced,
            text,
        }
    } else {
        LyricsPayload::none()
    })
}

async fn waterfall(c: &reqwest::Client, title: &str, artist: &str, album: &str, duration_ms: Option<u64>) -> Lookup {
    let (title, artist, album) = clean_track_query(title, artist, album);
    let primary = lrclib(c, &title, &artist, &album, duration_ms).await;
    if let Ok(ref p) = primary
        && settled(p)
    {
        return Ok(p.clone());
    }
    let secondary = netease(c, &title, &artist, duration_ms).await;
    match (primary, secondary) {
        (Ok(a), Ok(b)) => Ok(better(a, b)),
        (Ok(p), Err(())) | (Err(()), Ok(p)) if p.kind != Kind::None => Ok(p),
        _ => Err(()),
    }
}

#[tauri::command]
pub async fn fetch_lyrics(
    app: tauri::AppHandle,
    title: String,
    artist: String,
    album: Option<String>,
    duration_ms: Option<u64>,
) -> Result<LyricsPayload, String> {
    let key = cache_key(&title, &artist, duration_ms);
    let cache = app.state::<LyricsCache>();
    if cache.path.get().is_none() {
        let path = app
            .path()
            .app_cache_dir()
            .map_err(|e| e.to_string())?
            .join("lyrics_cache.json");
        let _ = cache.path.set(path);
    }
    let load = waterfall(
        crate::http::client(),
        &title,
        &artist,
        album.as_deref().unwrap_or(""),
        duration_ms,
    );
    cache.get_or_fetch(key, load).await.map_err(|()| "offline".to_string())
}
