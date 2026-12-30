use crate::oauth::{Tokens, callback_page, cred, parse_token_response, pkce_pair, random, respond, wait_for_code};
use base64::{Engine, engine::general_purpose::URL_SAFE_NO_PAD};
use reqwest::{Method, Url};
use serde::{Deserialize, Serialize};
use serde_json::{Value, json};
use std::net::TcpListener;
use std::sync::atomic::{AtomicBool, AtomicU64, Ordering};
use std::time::{Duration, Instant};
use tauri::{AppHandle, Emitter, State};

const BAKED_CLIENT_ID: Option<&str> = option_env!("WISP_SPOTIFY_CLIENT_ID");
const API: &str = "https://api.spotify.com/v1";
const HTTP_TIMEOUT: Duration = Duration::from_secs(10);
const SIGN_IN_LIMIT: Duration = Duration::from_secs(180);
/// Kept from the first release, so people stay connected.
const CREDENTIAL: &str = "com.wisp.app/spotify";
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
        let request = crate::http::client().post(TOKEN_URL).form(form).timeout(HTTP_TIMEOUT);
        let r = crate::http::logged_send("spotify", "spotify-auth", "POST", TOKEN_URL, request)
            .await
            .map_err(|e| (0, e.to_string()))?;
        let status = r.status().as_u16();
        let body = r.text().await.map_err(|e| (status, e.to_string()))?;
        if status != 200 {
            return Err((status, body));
        }
        parse_token_response(&body, previous).map_err(|e| (status, e))
    }

    async fn access(&self, force: bool) -> Result<String, String> {
        let mut s = self.session.lock().await;
        if s.stored.is_none() {
            s.stored = cred::load(CREDENTIAL);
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
                    if let Err(e) = cred::save(CREDENTIAL, &next) {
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
                cred::delete(CREDENTIAL);
                *s = Session::default();
                Err("reconnect".into())
            }
            Err((_, e)) => Err(e),
        }
    }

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
            let r = crate::http::logged_send("spotify", "spotify-api", method.as_str(), url, req)
                .await
                .map_err(|e| e.to_string())?;
            let status = r.status().as_u16();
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
        s.stored = cred::load(CREDENTIAL);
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

    let waited =
        tauri::async_runtime::spawn_blocking(move || wait_for_code(&listener, &csrf, &cancel_token, SIGN_IN_LIMIT))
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
            respond(&mut stream, &callback_page(false, "", "", ""));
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
        respond(&mut stream, &callback_page(false, "", "", ""));
        state.needs_custom.store(true, Ordering::Relaxed);
        return Ok(state.status(None));
    }
    let me: Value = me.json().await.map_err(|e| e.to_string())?;
    let stored = stored_account(&me, tokens.refresh, client_id);
    cred::save(CREDENTIAL, &stored)?;
    respond(
        &mut stream,
        &callback_page(true, "Spotify", &stored.display_name, &stored.avatar_url),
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
    cred::delete(CREDENTIAL);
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
