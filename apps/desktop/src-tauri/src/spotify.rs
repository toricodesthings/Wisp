use base64::{Engine, engine::general_purpose::URL_SAFE_NO_PAD};
use reqwest::{Method, Url};
use serde::{Deserialize, Serialize};
use serde_json::{Value, json};
use sha2::{Digest, Sha256};
use std::io::{Read, Write};
use std::net::TcpListener;
use std::sync::atomic::{AtomicBool, AtomicU64, Ordering};
use std::time::{Duration, Instant};
use tauri::{AppHandle, Emitter, State};

const BAKED_CLIENT_ID: Option<&str> = option_env!("WISP_SPOTIFY_CLIENT_ID");
const API: &str = "https://api.spotify.com/v1";
const HTTP_TIMEOUT: Duration = Duration::from_secs(10);
const TOKEN_URL: &str = "https://accounts.spotify.com/api/token";
/// Spotify's dashboard only accepts a loopback redirect with an explicit port.
pub const REDIRECT_PORT: u16 = 8888;

pub const SCOPES: [&str; 8] = [
    "user-read-playback-state",
    "user-read-currently-playing",
    "user-modify-playback-state",
    "user-read-recently-played",
    "playlist-read-private",
    "playlist-read-collaborative",
    "user-library-read",
    "user-library-modify",
];

use crate::now_ms;

pub fn pkce_challenge(verifier: &str) -> String {
    URL_SAFE_NO_PAD.encode(Sha256::digest(verifier.as_bytes()))
}

pub fn pkce_pair(random: [u8; 32]) -> (String, String) {
    let verifier = URL_SAFE_NO_PAD.encode(random);
    let challenge = pkce_challenge(&verifier);
    (verifier, challenge)
}

pub fn build_authorize_url(client_id: &str, port: u16, challenge: &str, state: &str) -> String {
    Url::parse_with_params(
        "https://accounts.spotify.com/authorize",
        [
            ("client_id", client_id),
            ("response_type", "code"),
            ("redirect_uri", &format!("http://127.0.0.1:{port}/callback")),
            ("code_challenge_method", "S256"),
            ("code_challenge", challenge),
            ("state", state),
            ("scope", &SCOPES.join(" ")),
        ],
    )
    .map_or_else(|_| String::new(), String::from)
}

fn constant_time_eq(a: &str, b: &str) -> bool {
    a.len() == b.len() && a.bytes().zip(b.bytes()).fold(0, |acc, (x, y)| acc | (x ^ y)) == 0
}

/// Extracts the authorization `code` from the browser's callback request, rejecting a wrong `state`.
pub fn parse_callback_request(request: &str, expected_state: &str) -> Result<String, String> {
    let target = request
        .lines()
        .next()
        .and_then(|l| l.split_whitespace().nth(1))
        .ok_or("bad request")?;
    let url = Url::parse(&format!("http://127.0.0.1{target}")).map_err(|e| e.to_string())?;
    if url.path() != "/callback" {
        return Err("bad path".into());
    }
    let get = |k: &str| url.query_pairs().find(|(n, _)| n == k).map(|(_, v)| v.into_owned());
    if !constant_time_eq(&get("state").unwrap_or_default(), expected_state) {
        return Err("state mismatch".into());
    }
    if let Some(err) = get("error") {
        return Err(err);
    }
    get("code").ok_or_else(|| "no code".into())
}

#[derive(Debug, PartialEq, Eq)]
pub struct Tokens {
    pub access: String,
    pub refresh: String,
    pub expires_in: u64,
}

/// A refresh response may omit `refresh_token`; the previous one then stays valid.
pub fn parse_token_response(body: &str, previous_refresh: &str) -> Result<Tokens, String> {
    let v: Value = serde_json::from_str(body).map_err(|e| e.to_string())?;
    let access = v["access_token"].as_str().ok_or("no access_token")?.to_string();
    Ok(Tokens {
        access,
        refresh: v["refresh_token"].as_str().unwrap_or(previous_refresh).to_string(),
        expires_in: v["expires_in"].as_u64().unwrap_or(3600),
    })
}

pub fn library_url(uris: &[&str]) -> String {
    Url::parse_with_params(&format!("{API}/me/library"), [("uris", uris.join(","))])
        .map_or_else(|_| String::new(), String::from)
}

pub fn search_url(query: &str) -> String {
    Url::parse_with_params(
        &format!("{API}/search"),
        [("q", query), ("type", "playlist,album,track"), ("limit", "4")],
    )
    .map_or_else(|_| String::new(), String::from)
}

/// Seconds to wait (default 30, capped at 3600) and the optional error `reason` of a `429`.
pub fn parse_rate_limit(retry_after: Option<&str>, body: &str) -> (u64, Option<String>) {
    let secs = retry_after
        .and_then(|s| s.trim().parse::<u64>().ok())
        .unwrap_or(30)
        .min(3600);
    let reason = serde_json::from_str::<Value>(body)
        .ok()
        .and_then(|v| v["error"]["reason"].as_str().map(String::from));
    (secs, reason)
}

#[derive(Serialize, Clone, Default, Debug, PartialEq, Eq)]
#[serde(rename_all = "camelCase")]
pub struct SpotifyCard {
    pub uri: String,
    pub name: String,
    pub subline: String,
    pub image_url: String,
    pub duration_ms: u64,
    pub album: String,
    pub tracks: u64,
    pub snapshot_id: String,
}

fn image(v: &Value) -> String {
    v["images"][0]["url"]
        .as_str()
        .or_else(|| v["album"]["images"][0]["url"].as_str())
        .unwrap_or("")
        .to_string()
}

fn artists(v: &Value) -> String {
    v["artists"]
        .as_array()
        .map(|a| {
            a.iter()
                .filter_map(|x| x["name"].as_str())
                .collect::<Vec<_>>()
                .join(", ")
        })
        .unwrap_or_default()
}

pub fn track_card(v: &Value) -> Option<SpotifyCard> {
    Some(SpotifyCard {
        uri: v["uri"].as_str()?.to_string(),
        name: v["name"].as_str()?.to_string(),
        subline: artists(v),
        image_url: image(v),
        duration_ms: v["duration_ms"].as_u64().unwrap_or(0),
        album: v["album"]["name"].as_str().unwrap_or("").into(),
        tracks: 0,
        snapshot_id: String::new(),
    })
}

/// Entries of one playlist or Liked Songs page; playlists renamed each entry's `track` to `item` in Feb 2026.
pub fn page_tracks(page: &Value) -> Vec<SpotifyCard> {
    page["items"]
        .as_array()
        .map(|a| {
            a.iter()
                .filter_map(|i| track_card(if i["item"].is_object() { &i["item"] } else { &i["track"] }))
                .collect()
        })
        .unwrap_or_default()
}

/// Only what a track card shows; the default payload carries markets and album extras for every row.
pub const PLAYLIST_ITEMS_FIELDS: &str =
    "next,items(item(type,id,uri,name,duration_ms,artists(name),album(name,images)))";

const PLAYER_EXTRAS_TTL: Duration = Duration::from_secs(45);

#[derive(Default)]
pub struct PlayerExtras {
    track_uri: String,
    liked: bool,
    queue: Vec<SpotifyCard>,
    at: Option<Instant>,
}

impl PlayerExtras {
    pub fn fresh(&self, track_uri: &str, now: Instant) -> Option<(bool, Vec<SpotifyCard>)> {
        let at = self.at?;
        (self.track_uri == track_uri && now.duration_since(at) < PLAYER_EXTRAS_TTL)
            .then(|| (self.liked, self.queue.clone()))
    }

    pub fn store(&mut self, track_uri: &str, liked: bool, queue: Vec<SpotifyCard>, now: Instant) {
        *self = Self {
            track_uri: track_uri.into(),
            liked,
            queue,
            at: Some(now),
        };
    }

    pub fn set_liked(&mut self, track_uri: &str, liked: bool) {
        if self.track_uri == track_uri {
            self.liked = liked;
        }
    }
}

/// The API path for one page of a playlist's tracks; Liked Songs pages cap at 50.
pub fn tracks_page_path(uri: &str, offset: usize) -> Option<String> {
    if uri == "spotify:collection:tracks" {
        return Some(format!("/me/tracks?limit=50&offset={offset}"));
    }
    let id = uri.strip_prefix("spotify:playlist:")?;
    Some(format!(
        "/playlists/{id}/items?limit=100&offset={offset}&additional_types=track&fields={PLAYLIST_ITEMS_FIELDS}"
    ))
}

/// Playlist counts live in `items.total`; the field is absent for playlists the user neither owns nor collaborates on.
pub fn playlist_card(v: &Value) -> Option<SpotifyCard> {
    let tracks = v["items"]["total"].as_u64();
    let subline = match tracks {
        Some(n) => format!("Playlist · {n} tracks"),
        None => v["owner"]["display_name"]
            .as_str()
            .map_or_else(|| "Playlist".into(), |o| format!("Playlist · {o}")),
    };
    Some(SpotifyCard {
        uri: v["uri"].as_str()?.into(),
        name: v["name"].as_str()?.into(),
        subline,
        image_url: image(v),
        tracks: tracks.unwrap_or(0),
        snapshot_id: v["snapshot_id"].as_str().unwrap_or("").into(),
        ..Default::default()
    })
}

fn album_card(v: &Value) -> Option<SpotifyCard> {
    Some(SpotifyCard {
        uri: v["uri"].as_str()?.into(),
        name: v["name"].as_str()?.into(),
        subline: format!("Album · {}", artists(v)),
        image_url: image(v),
        ..Default::default()
    })
}

#[derive(Serialize, Default, Clone)]
#[serde(rename_all = "camelCase")]
pub struct SpotifyAuthStatus {
    pub connected: bool,
    pub account_name: String,
    pub avatar_url: String,
    pub custom_client_id: bool,
    pub has_client_id: bool,
    pub needs_custom_client_id: bool,
    pub rate_limited_until: u64,
}

#[derive(Serialize, Default)]
#[serde(rename_all = "camelCase")]
pub struct SpotifyPlayerSnapshot {
    pub track_uri: String,
    pub context_uri: String,
    pub title: String,
    pub liked: bool,
    pub shuffle: bool,
    pub repeat: String,
    pub playing: bool,
    pub progress_ms: u64,
    pub duration_ms: u64,
    pub timestamp: u64,
    pub album: String,
    pub artist: String,
    pub image_url: String,
    pub queue: Vec<SpotifyCard>,
}

#[derive(Deserialize)]
#[serde(tag = "type", rename_all = "camelCase")]
pub enum SpotifyCmd {
    Play { uri: String },
    PlayAt { context: String, uri: String },
    Toggle { playing: bool },
    Next,
    Previous,
    Seek { ms: u64 },
    Shuffle { on: bool },
    Repeat { mode: String },
}

#[derive(Deserialize)]
#[serde(rename_all = "lowercase")]
pub enum BrowseKind {
    Recent,
    Playlists,
    Queue,
}

#[derive(Serialize, Deserialize, Clone)]
#[serde(rename_all = "camelCase")]
struct Stored {
    refresh_token: String,
    client_id: String,
    display_name: String,
    avatar_url: String,
}

#[derive(Default)]
struct Session {
    stored: Option<Stored>,
    access: String,
    expires_at: u64,
}

pub struct SpotifyState {
    session: tauri::async_runtime::Mutex<Session>,
    player_extras: std::sync::Mutex<PlayerExtras>,
    cancel: std::sync::Mutex<Option<std::sync::Arc<AtomicBool>>>,
    blocked_until: AtomicU64,
    needs_custom: AtomicBool,
    auth_url: std::sync::Mutex<String>,
}

impl Default for SpotifyState {
    fn default() -> Self {
        Self {
            session: tauri::async_runtime::Mutex::new(Session::default()),
            player_extras: Default::default(),
            cancel: std::sync::Mutex::new(None),
            blocked_until: AtomicU64::new(0),
            needs_custom: AtomicBool::new(false),
            auth_url: std::sync::Mutex::new(String::new()),
        }
    }
}

#[cfg(windows)]
mod cred {
    use super::Stored;
    use windows::Win32::Security::Credentials::{
        CRED_PERSIST_LOCAL_MACHINE, CRED_TYPE_GENERIC, CREDENTIALW, CredDeleteW, CredFree, CredReadW, CredWriteW,
    };
    use windows::core::{PCWSTR, PWSTR};

    const TARGET: &str = "com.wisp.app/spotify";
    const MAX_BLOB: usize = 2560;

    fn target() -> Vec<u16> {
        TARGET.encode_utf16().chain(std::iter::once(0)).collect()
    }

    pub fn save(stored: &Stored) -> Result<(), String> {
        let mut blob = serde_json::to_vec(stored).map_err(|e| e.to_string())?;
        if blob.len() > MAX_BLOB {
            return Err("credential too large".into());
        }
        let mut name = target();
        let cred = CREDENTIALW {
            Type: CRED_TYPE_GENERIC,
            TargetName: PWSTR(name.as_mut_ptr()),
            CredentialBlobSize: blob.len() as u32,
            CredentialBlob: blob.as_mut_ptr(),
            Persist: CRED_PERSIST_LOCAL_MACHINE,
            ..Default::default()
        };
        unsafe { CredWriteW(&cred, 0) }.map_err(|e| e.to_string())
    }

    pub fn load() -> Option<Stored> {
        let name = target();
        let mut out = std::ptr::null_mut::<CREDENTIALW>();
        unsafe { CredReadW(PCWSTR(name.as_ptr()), CRED_TYPE_GENERIC, None, &mut out) }.ok()?;
        let stored = unsafe {
            let c = &*out;
            let bytes = std::slice::from_raw_parts(c.CredentialBlob, c.CredentialBlobSize as usize);
            serde_json::from_slice(bytes).ok()
        };
        unsafe { CredFree(out as *const _) };
        stored
    }

    pub fn delete() {
        let name = target();
        let _ = unsafe { CredDeleteW(PCWSTR(name.as_ptr()), CRED_TYPE_GENERIC, None) };
    }
}

#[cfg(not(windows))]
mod cred {
    use super::Stored;

    pub fn save(_: &Stored) -> Result<(), String> {
        Err("Spotify sign-in needs Windows".into())
    }

    pub fn load() -> Option<Stored> {
        None
    }

    pub fn delete() {}
}

fn random<const N: usize>() -> Result<[u8; N], String> {
    let mut buf = [0u8; N];
    #[cfg(windows)]
    {
        use windows::Win32::Security::Cryptography::{BCRYPT_USE_SYSTEM_PREFERRED_RNG, BCryptGenRandom};
        let status = unsafe { BCryptGenRandom(None, &mut buf, BCRYPT_USE_SYSTEM_PREFERRED_RNG) };
        if status.is_err() {
            return Err("random failed".into());
        }
    }
    #[cfg(not(windows))]
    std::fs::File::open("/dev/urandom")
        .and_then(|mut f| f.read_exact(&mut buf))
        .map_err(|e| e.to_string())?;
    Ok(buf)
}

/// Only well-formed Spotify URIs may reach the API body or the shell fallback.
pub fn valid_spotify_uri(u: &str) -> bool {
    let mut parts = u.split(':');
    parts.next() == Some("spotify")
        && matches!(
            parts.next(),
            Some("track" | "album" | "playlist" | "artist" | "collection" | "user")
        )
        && u.chars()
            .all(|c| c.is_ascii_alphanumeric() || c == ':' || c == '_' || c == '-')
}

async fn open_url(url: &str) -> Result<(), String> {
    if !(valid_spotify_uri(url) || url.starts_with("https://accounts.spotify.com/")) {
        return Err("refused to open that address".into());
    }
    crate::open_url_async(url.to_string()).await
}

const EYES_HAPPY: &str = include_str!("../assets/eyes-happy.svg");
const EYES_NEUTRAL: &str = include_str!("../assets/eyes-neutral.svg");
const STARS: [(u16, u16, f32, bool); 21] = [
    (74, 52, 1.2, false),
    (148, 126, 0.9, false),
    (220, 40, 1.5, false),
    (312, 86, 0.8, false),
    (642, 48, 1.3, false),
    (746, 108, 1.6, false),
    (798, 62, 0.9, false),
    (110, 326, 1.1, false),
    (184, 384, 0.8, false),
    (690, 344, 1.2, false),
    (776, 390, 1.4, false),
    (52, 214, 0.9, false),
    (812, 240, 1.1, false),
    (540, 36, 0.8, false),
    (126, 74, 1.1, true),
    (278, 364, 1.3, true),
    (596, 92, 1.4, true),
    (724, 194, 1.0, true),
    (164, 248, 1.2, true),
    (648, 396, 1.0, true),
    (806, 152, 1.2, true),
];

/// The page the browser lands on after Spotify sign-in; `name` and `avatar` come from Spotify, so both are escaped.
pub fn callback_page(ok: bool, name: &str, avatar: &str) -> String {
    let esc = |s: &str| {
        s.replace('&', "&amp;")
            .replace('<', "&lt;")
            .replace('>', "&gt;")
            .replace('"', "&quot;")
    };
    let stars: String = STARS
        .iter()
        .map(|&(x, y, r, warm)| {
            let (fill, op) = if warm { ("#ffe9c4", 0.78) } else { ("#dfe8ff", 0.68) };
            format!(r#"<circle cx="{x}" cy="{y}" r="{r}" fill="{fill}" opacity="{op}"/>"#)
        })
        .collect();
    let (tone, eyes, title, sub, glyph) = if ok {
        (
            "ok",
            EYES_HAPPY,
            "Spotify connected",
            "You can close this tab and return to Wisp.",
            r#"<circle class="draw ring" cx="19" cy="19" r="17.4"/><path class="draw tick" d="M13 19.5l4 4 8-9"/>"#,
        )
    } else {
        (
            "denied",
            EYES_NEUTRAL,
            "Connection cancelled",
            "Nothing was saved. Try again from Wisp anytime.",
            r#"<circle cx="19" cy="19" r="8"/><path d="M19 15v4.5M19 23h.01"/>"#,
        )
    };
    let who = if ok {
        let pic = if avatar.starts_with("https://") {
            format!(r#"<img class="avatar" src="{}" alt="">"#, esc(avatar))
        } else {
            let initial = name.chars().next().unwrap_or('W').to_uppercase().to_string();
            format!(r#"<span class="avatar">{}</span>"#, esc(&initial))
        };
        format!(r#"<div class="meta">{pic}<b>{}</b></div>"#, esc(name))
    } else {
        String::new()
    };
    format!(
        r##"<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>{title} · Wisp</title><style>
:root{{color-scheme:dark;--accent:#ffc98a;--lunar:#c8daf5;--ink:#e8edf5;--ink-soft:#b8c5d4;--ink-muted:#8899b0;--tone:var(--accent)}}
.denied{{--tone:var(--lunar)}}
*{{box-sizing:border-box}}
body{{margin:0;min-height:100vh;display:grid;place-items:center;overflow:hidden;font-family:Sora,system-ui,sans-serif;background:radial-gradient(62% 54% at 86% 12%,color-mix(in oklab,var(--tone) 10%,transparent),transparent 64%),radial-gradient(68% 52% at 18% 92%,color-mix(in oklab,var(--lunar) 11%,transparent),transparent 68%),linear-gradient(175deg,#071022 0%,#091428 45%,#0c1a34 100%)}}
.stars{{position:fixed;inset:0;width:100%;height:100%;pointer-events:none}}
.card{{position:relative;width:min(456px,calc(100vw - 32px));padding:30px 34px 32px;border-radius:28px;corner-shape:superellipse(1.3);display:flex;flex-direction:column;align-items:center;gap:14px;text-align:center;background:radial-gradient(90% 60% at 50% 0%,color-mix(in oklab,var(--tone) 8%,transparent),transparent 65%),color-mix(in oklab,#0f1f3d 76%,transparent);backdrop-filter:blur(26px) saturate(1.4);box-shadow:inset 0 1px 0 color-mix(in oklab,white 12%,transparent),inset 0 0 0 1px color-mix(in oklab,white 9%,transparent),0 36px 96px -16px rgb(2 6 16/.72)}}
.card::after{{content:"";position:absolute;inset:-1px;padding:1.5px;border-radius:inherit;corner-shape:inherit;pointer-events:none;background:linear-gradient(135deg,rgba(255,232,168,.92) 0%,rgba(255,224,158,.24) 16%,transparent 34%,transparent 66%,rgba(200,218,245,.22) 84%,rgba(255,236,184,.88) 100%);-webkit-mask:linear-gradient(#000 0 0) content-box,linear-gradient(#000 0 0);-webkit-mask-composite:xor;mask:linear-gradient(#000 0 0) content-box exclude,linear-gradient(#000 0 0)}}
.denied .card::after{{background:linear-gradient(135deg,rgba(200,218,245,.82) 0%,rgba(200,218,245,.18) 16%,transparent 36%,transparent 68%,rgba(200,218,245,.16) 86%,rgba(220,232,252,.74) 100%)}}
.card::before{{content:"";position:absolute;inset:-1px;z-index:-1;border-radius:inherit;pointer-events:none;background:radial-gradient(120px 64px at 8% 4%,color-mix(in oklab,var(--tone) 26%,transparent),transparent 72%),radial-gradient(120px 64px at 92% 96%,color-mix(in oklab,var(--tone) 22%,transparent),transparent 72%);filter:blur(8px);opacity:.75}}
.eyes{{height:54px;aspect-ratio:120/62}}.eyes svg{{display:block;width:100%;height:100%}}
.crest{{position:relative;width:248px;height:44px;display:grid;place-items:center;margin:-2px 0 2px}}
.crest>svg{{position:absolute;inset:0;width:100%;height:100%}}
.medal{{position:relative;width:38px;height:38px;border-radius:999px;color:var(--tone);background:color-mix(in oklab,var(--tone) 13%,#0b162a);box-shadow:0 0 28px -2px color-mix(in oklab,var(--tone) 40%,transparent)}}
.medal svg{{display:block;width:38px;height:38px;fill:none;stroke:currentColor;stroke-width:1.5;stroke-linecap:round;stroke-linejoin:round}}
.ok .medal .ring{{stroke-opacity:.6;stroke-width:1.25}}
.denied .medal{{box-shadow:inset 0 0 0 1.25px color-mix(in oklab,var(--lunar) 42%,transparent),0 0 24px -4px color-mix(in oklab,var(--lunar) 32%,transparent)}}
.draw{{stroke-dasharray:110;stroke-dashoffset:110;animation:draw .7s cubic-bezier(.3,.7,.2,1) forwards}}
.tick{{stroke-dasharray:18;stroke-dashoffset:18;animation-delay:.45s;animation-duration:.4s}}
@keyframes draw{{to{{stroke-dashoffset:0}}}}
@media (prefers-reduced-motion:reduce){{.draw{{animation:none;stroke-dashoffset:0}}}}
.copy{{display:flex;flex-direction:column;align-items:center;gap:4px}}
h1{{margin:0;font:600 22.5px/1.15 Outfit,system-ui,sans-serif;letter-spacing:-.02em;color:var(--ink)}}
p{{margin:0;max-width:320px;font:400 13px/1.45 Sora,system-ui,sans-serif;color:var(--ink-soft)}}
.meta{{display:inline-flex;align-items:center;gap:8px;padding:4px 12px 4px 5px;border-radius:999px;background:color-mix(in oklab,var(--ink) 5.5%,transparent);box-shadow:inset 0 0 0 1px color-mix(in oklab,white 8%,transparent);font:500 12px/1 Sora,system-ui,sans-serif;color:var(--ink)}}
.avatar{{width:22px;height:22px;border-radius:999px;object-fit:cover;display:grid;place-items:center;font:600 11px/1 Outfit,system-ui,sans-serif;color:var(--ink);background:linear-gradient(135deg,#354b7a,#6b4e7c 55%,#d4935a);box-shadow:inset 0 0 0 1px color-mix(in oklab,white 22%,transparent)}}
</style>
<body class="{tone}">
<svg class="stars" viewBox="0 0 860 442" preserveAspectRatio="xMidYMid slice" aria-hidden="true">{stars}</svg>
<main class="card">
<div class="eyes" aria-hidden="true">{eyes}</div>
<div class="crest" aria-hidden="true"><svg viewBox="0 0 248 44"><defs><linearGradient id="l" x1="0" x2="1"><stop offset="0" stop-color="var(--tone)" stop-opacity="0"/><stop offset="1" stop-color="var(--tone)" stop-opacity=".55"/></linearGradient><linearGradient id="r" x1="0" x2="1"><stop offset="0" stop-color="var(--tone)" stop-opacity=".55"/><stop offset="1" stop-color="var(--tone)" stop-opacity="0"/></linearGradient></defs><g fill="none" stroke-linecap="round"><path d="M8,22 C44,22 72,11 102,15" stroke="url(#l)" stroke-width="1.2"/><path d="M8,22 C44,22 72,33 102,29" stroke="url(#l)" stroke-opacity=".55"/><path d="M240,22 C204,22 176,11 146,15" stroke="url(#r)" stroke-width="1.2"/><path d="M240,22 C204,22 176,33 146,29" stroke="url(#r)" stroke-opacity=".55"/></g></svg><div class="medal"><svg viewBox="0 0 38 38">{glyph}</svg></div></div>
<div class="copy"><h1>{title}</h1><p>{sub}</p></div>
{who}
</main>"##
    )
}

pub fn wait_for_code(
    listener: &TcpListener,
    state: &str,
    cancel: &AtomicBool,
) -> Result<(String, std::net::TcpStream), String> {
    listener.set_nonblocking(true).map_err(|e| e.to_string())?;
    let deadline = std::time::Instant::now() + Duration::from_secs(180);
    loop {
        if cancel.load(Ordering::Relaxed) {
            return Err("cancelled".into());
        }
        if std::time::Instant::now() > deadline {
            return Err("timed out".into());
        }
        match listener.accept() {
            Ok((mut stream, _)) => {
                stream.set_nonblocking(false).map_err(|e| e.to_string())?;
                stream.set_read_timeout(Some(Duration::from_secs(5))).ok();
                let mut buf = [0u8; 4096];
                let n = stream.read(&mut buf).unwrap_or(0);
                // Speculative browser preconnect sockets close with 0 bytes before the real redirect arrives.
                if n == 0 {
                    continue;
                }
                match parse_callback_request(&String::from_utf8_lossy(&buf[..n]), state) {
                    Ok(code) => return Ok((code, stream)),
                    Err(e) if e == "bad path" => {
                        let _ = stream
                            .write_all(b"HTTP/1.1 404 Not Found\r\nContent-Length: 0\r\nConnection: close\r\n\r\n");
                    }
                    Err(e) if e == "bad request" || e == "state mismatch" => {
                        let _ = stream
                            .write_all(b"HTTP/1.1 400 Bad Request\r\nContent-Length: 0\r\nConnection: close\r\n\r\n");
                    }
                    Err(e) => {
                        respond(&mut stream, &callback_page(false, "", ""));
                        return Err(e);
                    }
                }
            }
            Err(e) if e.kind() == std::io::ErrorKind::WouldBlock => std::thread::sleep(Duration::from_millis(50)),
            Err(e) => return Err(e.to_string()),
        }
    }
}

fn respond(stream: &mut std::net::TcpStream, html: &str) {
    let head = format!(
        "HTTP/1.1 200 OK\r\nContent-Type: text/html; charset=utf-8\r\nContent-Length: {}\r\nConnection: close\r\n\r\n",
        html.len()
    );
    let _ = stream.write_all(head.as_bytes());
    let _ = stream.write_all(html.as_bytes());
}

fn client_id_for(stored: Option<&Stored>) -> Option<String> {
    stored
        .map(|s| s.client_id.clone())
        .or_else(|| BAKED_CLIENT_ID.map(String::from))
}

impl SpotifyState {
    fn status(&self, stored: Option<&Stored>) -> SpotifyAuthStatus {
        SpotifyAuthStatus {
            connected: stored.is_some(),
            account_name: stored.map(|s| s.display_name.clone()).unwrap_or_default(),
            avatar_url: stored.map(|s| s.avatar_url.clone()).unwrap_or_default(),
            custom_client_id: stored.is_some_and(|s| Some(s.client_id.as_str()) != BAKED_CLIENT_ID),
            has_client_id: client_id_for(stored).is_some(),
            needs_custom_client_id: self.needs_custom.load(Ordering::Relaxed),
            rate_limited_until: self.blocked_until.load(Ordering::Relaxed),
        }
    }

    async fn token_request(&self, form: &[(&str, &str)], previous: &str) -> Result<Tokens, (u16, String)> {
        let started = std::time::Instant::now();
        let r = match crate::http::client()
            .post(TOKEN_URL)
            .form(form)
            .timeout(HTTP_TIMEOUT)
            .send()
            .await
        {
            Ok(r) => r,
            Err(e) => {
                let err_str = e.to_string();
                crate::logging::http_done(
                    "spotify",
                    "spotify-auth",
                    "POST",
                    TOKEN_URL,
                    Err(&err_str),
                    started.elapsed().as_millis() as u64,
                );
                return Err((0, err_str));
            }
        };
        let status = r.status().as_u16();
        crate::logging::http_done(
            "spotify",
            "spotify-auth",
            "POST",
            TOKEN_URL,
            Ok(status),
            started.elapsed().as_millis() as u64,
        );
        let body = r.text().await.map_err(|e| (status, e.to_string()))?;
        if status != 200 {
            return Err((status, body));
        }
        parse_token_response(&body, previous).map_err(|e| (status, e))
    }

    /// Returns a live access token, refreshing under the session lock when it is within 60 s of expiry.
    async fn access(&self, force: bool) -> Result<String, String> {
        let mut s = self.session.lock().await;
        if s.stored.is_none() {
            s.stored = cred::load();
        }
        let stored = s.stored.clone().ok_or("not connected")?;
        if !force && !s.access.is_empty() && now_ms() + 60_000 < s.expires_at {
            return Ok(s.access.clone());
        }
        let form = [
            ("grant_type", "refresh_token"),
            ("refresh_token", stored.refresh_token.as_str()),
            ("client_id", stored.client_id.as_str()),
        ];
        match self.token_request(&form, &stored.refresh_token).await {
            Ok(t) => {
                if t.refresh != stored.refresh_token {
                    let next = Stored {
                        refresh_token: t.refresh,
                        ..stored
                    };
                    if let Err(e) = cred::save(&next) {
                        tracing::warn!(scope = "spotify", err = %e, "failed to save refreshed spotify credential");
                        return Err(e);
                    }
                    s.stored = Some(next);
                }
                s.access = t.access.clone();
                s.expires_at = now_ms() + t.expires_in * 1000;
                Ok(t.access)
            }
            Err((_, body)) if body.contains("invalid_grant") => {
                tracing::warn!(
                    scope = "spotify",
                    "spotify refresh token invalid_grant; clearing session"
                );
                cred::delete();
                *s = Session::default();
                Err("reconnect".into())
            }
            Err((_, e)) => Err(e),
        }
    }

    /// One Web API call: honours the 429 breaker and retries once after a 401.
    async fn call(&self, method: Method, url: &str, body: Option<Value>) -> Result<(u16, Value), String> {
        for attempt in 0..2 {
            if now_ms() < self.blocked_until.load(Ordering::Relaxed) {
                return Err("rate limited".into());
            }
            let token = self.access(attempt == 1).await?;
            let mut req = crate::http::client()
                .request(method.clone(), url)
                .bearer_auth(token)
                .timeout(HTTP_TIMEOUT);
            req = match &body {
                Some(b) => req.json(b),
                None if method != Method::GET => req.header("Content-Length", "0"),
                None => req,
            };
            let started = std::time::Instant::now();
            let r = match req.send().await {
                Ok(r) => r,
                Err(e) => {
                    let err_str = e.to_string();
                    crate::logging::http_done(
                        "spotify",
                        "spotify-api",
                        method.as_str(),
                        url,
                        Err(&err_str),
                        started.elapsed().as_millis() as u64,
                    );
                    return Err(err_str);
                }
            };
            let status = r.status().as_u16();
            crate::logging::http_done(
                "spotify",
                "spotify-api",
                method.as_str(),
                url,
                Ok(status),
                started.elapsed().as_millis() as u64,
            );
            if status == 429 {
                let retry = r
                    .headers()
                    .get("retry-after")
                    .and_then(|v| v.to_str().ok())
                    .map(String::from);
                let text = r.text().await.unwrap_or_default();
                let (secs, _) = parse_rate_limit(retry.as_deref(), &text);
                tracing::warn!(
                    scope = "spotify",
                    service = "spotify-api",
                    retry_after_s = secs,
                    "spotify rate-limit breaker activated"
                );
                self.blocked_until
                    .store(now_ms() + (secs + 1) * 1000, Ordering::Relaxed);
                return Err("rate limited".into());
            }
            if status == 401 && attempt == 0 {
                tracing::warn!(
                    scope = "spotify",
                    service = "spotify-api",
                    "spotify 401; refreshing token and retrying"
                );
                continue;
            }
            let text = r.text().await.unwrap_or_default();
            return Ok((status, serde_json::from_str(&text).unwrap_or(Value::Null)));
        }
        Err("unauthorized".into())
    }

    async fn get(&self, path: &str) -> Result<(u16, Value), String> {
        self.call(Method::GET, &format!("{API}{path}"), None).await
    }
}

#[tauri::command]
pub async fn spotify_status(state: State<'_, SpotifyState>) -> Result<SpotifyAuthStatus, String> {
    let mut s = state.session.lock().await;
    if s.stored.is_none() {
        s.stored = cred::load();
    }
    Ok(state.status(s.stored.as_ref()))
}

async fn bind_loopback() -> Result<TcpListener, String> {
    for _ in 0..5 {
        match TcpListener::bind(("127.0.0.1", REDIRECT_PORT)) {
            Ok(listener) => return Ok(listener),
            Err(_) => tokio::time::sleep(Duration::from_millis(50)).await,
        }
    }
    tracing::warn!(
        scope = "spotify",
        port = REDIRECT_PORT,
        "spotify oauth loopback port busy"
    );
    Err(format!(
        "Port {REDIRECT_PORT} is busy; close the app using it and try again"
    ))
}

struct Authorization {
    code: String,
    stream: std::net::TcpStream,
    verifier: String,
    port: u16,
}

/// Opens Spotify's consent page and waits for the browser to come back with a code.
async fn authorize(state: &SpotifyState, client_id: &str) -> Result<Authorization, String> {
    let cancel_token = std::sync::Arc::new(AtomicBool::new(false));
    if let Ok(mut guard) = state.cancel.lock()
        && let Some(prev) = guard.replace(cancel_token.clone())
    {
        prev.store(true, Ordering::Relaxed);
    }
    state.needs_custom.store(false, Ordering::Relaxed);

    let listener = bind_loopback().await?;
    let port = listener.local_addr().map_err(|e| e.to_string())?.port();
    let (verifier, challenge) = pkce_pair(random()?);
    let csrf = URL_SAFE_NO_PAD.encode(random::<16>()?);
    let url = build_authorize_url(client_id, port, &challenge, &csrf);
    open_url(&url).await?;
    *state.auth_url.lock().map_err(|e| e.to_string())? = url;

    let waited = tauri::async_runtime::spawn_blocking(move || wait_for_code(&listener, &csrf, &cancel_token))
        .await
        .map_err(|e| e.to_string())?;
    let (code, stream) = waited.inspect_err(|e| {
        if e != "cancelled" {
            tracing::warn!(scope = "spotify", err = %e, "spotify oauth callback failed");
        }
    })?;
    Ok(Authorization {
        code,
        stream,
        verifier,
        port,
    })
}

async fn get_me(access: &str) -> Result<reqwest::Response, String> {
    let me_url = format!("{API}/me");
    let started = std::time::Instant::now();
    let sent = crate::http::client()
        .get(&me_url)
        .bearer_auth(access)
        .timeout(HTTP_TIMEOUT)
        .send()
        .await
        .map_err(|e| e.to_string());
    let status = sent.as_ref().map(|r| r.status().as_u16()).map_err(String::as_str);
    crate::logging::http_done(
        "spotify",
        "spotify-api",
        "GET",
        &me_url,
        status,
        started.elapsed().as_millis() as u64,
    );
    sent
}

fn chosen_client_id(custom: Option<&String>) -> Result<Option<String>, String> {
    if let Some(c) = custom
        && !(c.len() == 32 && c.bytes().all(|b| b.is_ascii_hexdigit()))
    {
        return Err("Client ID is 32 hex characters".into());
    }
    Ok(custom.cloned().or_else(|| BAKED_CLIENT_ID.map(String::from)))
}

fn stored_account(me: &Value, refresh_token: String, client_id: String) -> Stored {
    Stored {
        refresh_token,
        client_id,
        display_name: me["display_name"]
            .as_str()
            .or_else(|| me["id"].as_str())
            .unwrap_or("Spotify")
            .to_string(),
        avatar_url: me["images"][0]["url"].as_str().unwrap_or("").to_string(),
    }
}

#[tauri::command]
pub async fn spotify_connect(
    app: AppHandle,
    state: State<'_, SpotifyState>,
    custom_client_id: Option<String>,
) -> Result<SpotifyAuthStatus, String> {
    let custom = custom_client_id.filter(|c| !c.is_empty());
    let Some(client_id) = chosen_client_id(custom.as_ref())? else {
        state.needs_custom.store(true, Ordering::Relaxed);
        return Ok(state.status(None));
    };
    let Authorization {
        code,
        mut stream,
        verifier,
        port,
    } = authorize(&state, &client_id).await?;

    let redirect = format!("http://127.0.0.1:{port}/callback");
    let form = [
        ("grant_type", "authorization_code"),
        ("code", code.as_str()),
        ("redirect_uri", redirect.as_str()),
        ("client_id", client_id.as_str()),
        ("code_verifier", verifier.as_str()),
    ];
    let tokens = match state.token_request(&form, "").await {
        Ok(t) => t,
        Err((_, e)) => {
            respond(&mut stream, &callback_page(false, "", ""));
            return Err(e);
        }
    };
    let me = get_me(&tokens.access).await?;
    let me_status = me.status().as_u16();
    if me_status == 403 {
        tracing::warn!(
            scope = "spotify",
            "spotify /me returned 403; requiring custom client id"
        );
        respond(&mut stream, &callback_page(false, "", ""));
        state.needs_custom.store(true, Ordering::Relaxed);
        return Ok(state.status(None));
    }
    let me: Value = me.json().await.map_err(|e| e.to_string())?;
    let stored = stored_account(&me, tokens.refresh, client_id);
    cred::save(&stored)?;
    respond(
        &mut stream,
        &callback_page(true, &stored.display_name, &stored.avatar_url),
    );
    let mut s = state.session.lock().await;
    s.access = tokens.access;
    s.expires_at = now_ms() + tokens.expires_in * 1000;
    s.stored = Some(stored.clone());
    let status = state.status(Some(&stored));
    crate::logging::service_event("spotify", "spotify-oauth", "connected", None, None, false);
    let _ = app.emit(
        "spotify-auth",
        json!({ "displayName": stored.display_name, "avatarUrl": stored.avatar_url }),
    );
    Ok(status)
}

#[tauri::command]
pub async fn spotify_reopen_browser(state: State<'_, SpotifyState>) -> Result<(), String> {
    let url = state.auth_url.lock().map_err(|e| e.to_string())?.clone();
    if url.is_empty() {
        return Err("no sign-in in progress".into());
    }
    open_url(&url).await
}

#[tauri::command]
pub async fn spotify_open_dashboard() -> Result<(), String> {
    crate::open_url_async("https://developer.spotify.com/dashboard".into()).await
}

#[tauri::command]
pub fn spotify_cancel_connect(state: State<'_, SpotifyState>) {
    if let Ok(guard) = state.cancel.lock()
        && let Some(flag) = guard.as_ref()
    {
        flag.store(true, Ordering::Relaxed);
    }
}

#[tauri::command]
pub async fn spotify_disconnect(state: State<'_, SpotifyState>) -> Result<(), String> {
    cred::delete();
    *state.session.lock().await = Session::default();
    Ok(())
}

fn track_id(uri: &str) -> Option<&str> {
    uri.strip_prefix("spotify:track:")
}

#[tauri::command]
pub async fn spotify_sync_player(state: State<'_, SpotifyState>) -> Result<Option<SpotifyPlayerSnapshot>, String> {
    let (status, p) = state.get("/me/player").await?;
    if status == 204 || !p["item"].is_object() {
        return Ok(None);
    }
    let item = &p["item"];
    let uri = item["uri"].as_str().unwrap_or("").to_string();
    let reused = state
        .player_extras
        .lock()
        .ok()
        .and_then(|e| e.fresh(&uri, Instant::now()));
    let (liked, queue) = match reused {
        Some(hit) => hit,
        None => {
            let saved = async {
                match track_id(&uri) {
                    Some(_) => state
                        .get(&format!("/me/library/contains?uris={}", uri.replace(':', "%3A")))
                        .await
                        .ok()
                        .and_then(|(_, v)| v[0].as_bool())
                        .unwrap_or(false),
                    None => false,
                }
            };
            let upcoming = async {
                state
                    .get("/me/player/queue")
                    .await
                    .ok()
                    .and_then(|(_, v)| {
                        v["queue"]
                            .as_array()
                            .map(|q| q.iter().filter_map(track_card).take(12).collect::<Vec<_>>())
                    })
                    .unwrap_or_default()
            };
            let (liked, queue) = tokio::join!(saved, upcoming);
            if let Ok(mut extras) = state.player_extras.lock() {
                extras.store(&uri, liked, queue.clone(), Instant::now());
            }
            (liked, queue)
        }
    };
    let sampled_at = now_ms();
    let title = item["name"].as_str().unwrap_or("").to_string();
    let artist = artists(item);
    let playing = p["is_playing"].as_bool().unwrap_or(false);
    let progress_ms = p["progress_ms"].as_u64().unwrap_or(0);
    let duration_ms = item["duration_ms"].as_u64().unwrap_or(0);
    crate::waveform::backfill_timeline(&title, &artist, progress_ms, duration_ms, playing);
    Ok(Some(SpotifyPlayerSnapshot {
        track_uri: uri,
        context_uri: p["context"]["uri"].as_str().unwrap_or("").into(),
        title,
        liked,
        shuffle: p["shuffle_state"].as_bool().unwrap_or(false),
        repeat: p["repeat_state"].as_str().unwrap_or("off").into(),
        playing,
        progress_ms,
        duration_ms,
        timestamp: sampled_at,
        album: item["album"]["name"].as_str().unwrap_or("").into(),
        artist,
        image_url: image(item),
        queue,
    }))
}

#[tauri::command]
pub async fn spotify_toggle_saved(
    state: State<'_, SpotifyState>,
    track_uri: String,
    save: bool,
) -> Result<bool, String> {
    let method = if save { Method::PUT } else { Method::DELETE };
    let (status, _) = state.call(method, &library_url(&[&track_uri]), None).await?;
    let ok = (200..300).contains(&status);
    if ok && let Ok(mut extras) = state.player_extras.lock() {
        extras.set_liked(&track_uri, save);
    }
    Ok(ok)
}

#[tauri::command]
pub async fn spotify_transport(state: State<'_, SpotifyState>, cmd: SpotifyCmd) -> Result<(), String> {
    let valid = match &cmd {
        SpotifyCmd::Play { uri } => valid_spotify_uri(uri),
        SpotifyCmd::PlayAt { context, uri } => valid_spotify_uri(context) && valid_spotify_uri(uri),
        _ => true,
    };
    if !valid {
        return Err("bad uri".into());
    }
    // Anything Wisp plays or shuffles can reorder the queue without changing the track.
    if let Ok(mut extras) = state.player_extras.lock() {
        *extras = PlayerExtras::default();
    }
    let (method, path, body) = match &cmd {
        SpotifyCmd::Play { uri } => {
            let body = if uri.starts_with("spotify:track:") {
                json!({ "uris": [uri] })
            } else {
                json!({ "context_uri": uri })
            };
            (Method::PUT, "/me/player/play".to_string(), Some(body))
        }
        SpotifyCmd::PlayAt { context, uri } => (
            Method::PUT,
            "/me/player/play".to_string(),
            Some(json!({ "context_uri": context, "offset": { "uri": uri } })),
        ),
        SpotifyCmd::Toggle { playing } => (
            Method::PUT,
            format!("/me/player/{}", if *playing { "pause" } else { "play" }),
            None,
        ),
        SpotifyCmd::Next => (Method::POST, "/me/player/next".into(), None),
        SpotifyCmd::Previous => (Method::POST, "/me/player/previous".into(), None),
        SpotifyCmd::Seek { ms } => (Method::PUT, format!("/me/player/seek?position_ms={ms}"), None),
        SpotifyCmd::Shuffle { on } => (Method::PUT, format!("/me/player/shuffle?state={on}"), None),
        SpotifyCmd::Repeat { mode } => match mode.as_str() {
            "off" | "context" | "track" => (Method::PUT, format!("/me/player/repeat?state={mode}"), None),
            _ => return Err("bad repeat mode".into()),
        },
    };
    let (status, body_json) = state.call(method, &format!("{API}{path}"), body).await?;
    if (200..300).contains(&status) {
        return Ok(());
    }
    let reason = body_json["error"]["reason"].as_str().unwrap_or("");
    let no_player = status == 404 || (status == 403 && reason == "PREMIUM_REQUIRED");
    match (&cmd, no_player) {
        (SpotifyCmd::Play { uri } | SpotifyCmd::PlayAt { uri, .. }, true) => open_url(uri).await,
        _ => Err(format!("spotify {status}")),
    }
}

#[tauri::command]
pub async fn spotify_browse(state: State<'_, SpotifyState>, kind: BrowseKind) -> Result<Vec<SpotifyCard>, String> {
    Ok(match kind {
        BrowseKind::Recent => {
            let (_, v) = state.get("/me/player/recently-played?limit=12").await?;
            v["items"]
                .as_array()
                .map(|a| a.iter().filter_map(|i| track_card(&i["track"])).collect())
                .unwrap_or_default()
        }
        BrowseKind::Playlists => {
            let (lists, liked) = tokio::join!(state.get("/me/playlists?limit=50"), state.get("/me/tracks?limit=1"));
            let (_, v) = lists?;
            let mut cards: Vec<SpotifyCard> = v["items"]
                .as_array()
                .map(|a| a.iter().filter_map(playlist_card).collect())
                .unwrap_or_default();
            if let Ok((200, liked)) = liked
                && let Some(n) = liked["total"].as_u64()
            {
                cards.insert(
                    0,
                    SpotifyCard {
                        uri: "spotify:collection:tracks".into(),
                        name: "Liked Songs".into(),
                        subline: format!("Liked Songs · {n}"),
                        tracks: n,
                        ..Default::default()
                    },
                );
            }
            cards
        }
        BrowseKind::Queue => {
            let (_, v) = state.get("/me/player/queue").await?;
            v["queue"]
                .as_array()
                .map(|q| q.iter().filter_map(track_card).take(12).collect())
                .unwrap_or_default()
        }
    })
}

// shortcut: stops at 500 tracks to bound API calls per open, page on scroll if bigger playlists need searching.
#[tauri::command]
pub async fn spotify_playlist(state: State<'_, SpotifyState>, uri: String) -> Result<Vec<SpotifyCard>, String> {
    let mut out = Vec::new();
    let mut offset = 0;
    while out.len() < 500 {
        let path = tracks_page_path(&uri, offset)
            .filter(|_| valid_spotify_uri(&uri))
            .ok_or("bad uri")?;
        let (status, v) = state.get(&path).await?;
        if status == 403 || status == 404 {
            return Err("not shared".into());
        }
        let raw = v["items"].as_array().map_or(0, Vec::len);
        out.extend(page_tracks(&v));
        offset += raw;
        if raw == 0 || v["next"].is_null() {
            break;
        }
    }
    Ok(out)
}

#[tauri::command]
pub async fn spotify_search(state: State<'_, SpotifyState>, query: String) -> Result<Vec<SpotifyCard>, String> {
    let (_, v) = state.call(Method::GET, &search_url(&query), None).await?;
    let mut cards: Vec<SpotifyCard> = Vec::new();
    let list = |key: &str| v[key]["items"].as_array().cloned().unwrap_or_default();
    cards.extend(list("playlists").iter().filter_map(playlist_card));
    cards.extend(list("albums").iter().filter_map(album_card));
    cards.extend(list("tracks").iter().filter_map(track_card));
    cards.truncate(4);
    Ok(cards)
}
