//! Sign-in with a Mistwood account: browser, PKCE, a loopback listener, the token in Windows Credential Manager.

use crate::now_ms;
use crate::oauth::{Tokens, callback_page, cred, parse_token_response, pkce_pair, random, respond, wait_for_code};
use base64::{Engine, engine::general_purpose::URL_SAFE_NO_PAD};
use reqwest::Url;
use serde::{Deserialize, Serialize};
use serde_json::Value;
use std::net::TcpListener;
use std::sync::Arc;
use std::sync::atomic::{AtomicBool, Ordering};
use std::time::Duration;
use tauri::{AppHandle, State};

pub struct Env {
    pub issuer: &'static str,
    pub client_id: &'static str,
    /// Mistwood's return route, which sends the browser on to Wisp's loopback port.
    pub redirect: &'static str,
    pub account: &'static str,
    pub suffix: &'static str,
}

// shortcut: the client IDs are blank until Mistwood 1.6.0 registers Wisp; paste them here before releasing sign-in.
pub const PRODUCTION: Env = Env {
    issuer: "https://ep-bold-hat-behq8bra.neonauth.c-9.us-east-2.aws.neon.tech/accounts/auth",
    client_id: "",
    redirect: "https://accounts.mistwood.link/api/return/wisp",
    account: "https://accounts.mistwood.link",
    suffix: "",
};

pub const DEV: Env = Env {
    issuer: "https://ep-bold-unit-beztisnz.neonauth.c-9.us-east-2.aws.neon.tech/accounts/auth",
    client_id: "",
    redirect: "http://localhost:5173/api/return/wisp",
    account: "http://localhost:5173",
    suffix: "-dev",
};

const RESOURCE: &str = "https://wisp.mistwood.link";
const SCOPES: &str = "openid profile email offline_access";
const PORTS: [u16; 2] = [47831, 47832];
/// An emailed sign-in code can be slow to arrive.
const SIGN_IN_LIMIT: Duration = Duration::from_secs(600);
const HTTP_TIMEOUT: Duration = Duration::from_secs(10);
/// Credential Manager holds 2560 bytes, and imported pictures can be large `data:` URLs.
const STORED_PICTURE_MAX: usize = 1024;

fn env() -> &'static Env {
    if option_env!("WISP_MISTWOOD_DEV").is_some() {
        &DEV
    } else {
        &PRODUCTION
    }
}

pub fn authorize_url(env: &Env, challenge: &str, state: &str) -> String {
    Url::parse_with_params(
        &format!("{}/oauth2/authorize", env.issuer),
        [
            ("client_id", env.client_id),
            ("response_type", "code"),
            ("redirect_uri", env.redirect),
            ("scope", SCOPES),
            ("resource", RESOURCE),
            ("code_challenge_method", "S256"),
            ("code_challenge", challenge),
            ("state", state),
        ],
    )
    .map_or_else(|_| String::new(), String::from)
}

/// The return route reads the port from the front of `state`.
pub fn sign_in_state(port: u16, nonce: &str) -> String {
    format!("{port}.{nonce}")
}

#[derive(Debug, Default, Clone, PartialEq, Eq)]
pub struct Profile {
    pub name: String,
    pub email: String,
    pub picture: String,
}

pub fn parse_profile(body: &str) -> Result<Profile, String> {
    let v: Value = serde_json::from_str(body).map_err(|e| e.to_string())?;
    let email = v["email"].as_str().unwrap_or("").to_string();
    let name = v["name"]
        .as_str()
        .filter(|n| !n.trim().is_empty())
        .unwrap_or(&email)
        .to_string();
    if name.is_empty() {
        return Err("no profile".into());
    }
    let picture = v["picture"]
        .as_str()
        .filter(|p| p.starts_with("https://") || p.starts_with("data:image/"))
        .unwrap_or("")
        .to_string();
    Ok(Profile { name, email, picture })
}

/// The part of a picture address that goes into the credential.
pub fn stored_picture(picture: &str) -> &str {
    if picture.starts_with("https://") && picture.len() <= STORED_PICTURE_MAX {
        picture
    } else {
        ""
    }
}

/// Only this answer means the refresh token is dead; anything else keeps it.
pub fn is_invalid_grant(body: &str) -> bool {
    serde_json::from_str::<Value>(body).is_ok_and(|v| v["error"] == "invalid_grant")
}

#[derive(Serialize, Debug, PartialEq, Eq)]
#[serde(tag = "state", rename_all = "lowercase")]
pub enum AccountStatus {
    Unavailable,
    Out {
        ended: bool,
    },
    In {
        live: bool,
        name: String,
        email: String,
        picture: String,
    },
}

#[derive(Serialize, Deserialize, Clone)]
#[serde(rename_all = "camelCase")]
struct Stored {
    refresh_token: String,
    name: String,
    email: String,
    picture: String,
}

#[derive(Default)]
struct Session {
    stored: Option<Stored>,
    /// The full picture address, including ones too long to store.
    picture: String,
    access: String,
    expires_at: u64,
    stale: bool,
    /// Mistwood refused the refresh token: the person was signed out somewhere else.
    ended: bool,
}

impl Session {
    fn load(&mut self, target: &str) {
        if self.stored.is_none() {
            self.stored = cred::load(target);
            if let Some(s) = &self.stored {
                self.picture = s.picture.clone();
            }
        }
    }

    fn status(&self) -> AccountStatus {
        if cfg!(not(windows)) {
            return AccountStatus::Unavailable;
        }
        match &self.stored {
            Some(s) => AccountStatus::In {
                live: !self.stale,
                name: s.name.clone(),
                email: s.email.clone(),
                picture: self.picture.clone(),
            },
            None => AccountStatus::Out { ended: self.ended },
        }
    }

    /// Keeps the new token in memory even if the write fails: the old one no longer works.
    fn save(&mut self, target: &str, stored: Stored) {
        if let Err(e) = cred::save(target, &stored) {
            tracing::warn!(scope = "mistwood", err = %e, "failed to save the mistwood credential");
        }
        self.stored = Some(stored);
    }
}

#[derive(Default)]
pub struct MistwoodState {
    /// Held across refresh and save: a refresh token used twice signs the person out.
    session: tauri::async_runtime::Mutex<Session>,
    cancel: std::sync::Mutex<Option<Arc<AtomicBool>>>,
    auth_url: std::sync::Mutex<String>,
}

fn credential(app: &AppHandle) -> String {
    format!("{}/mistwood{}", app.config().identifier, env().suffix)
}

async fn token_request(form: &[(&str, &str)], previous: &str) -> Result<Tokens, String> {
    let url = format!("{}/oauth2/token", env().issuer);
    let request = crate::http::client().post(&url).form(form).timeout(HTTP_TIMEOUT);
    let r = crate::http::logged_send("mistwood", "mistwood-auth", "POST", &url, request)
        .await
        .map_err(|e| e.to_string())?;
    let status = r.status().as_u16();
    let body = r.text().await.map_err(|e| e.to_string())?;
    if status != 200 {
        return Err(if is_invalid_grant(&body) {
            "invalid_grant".into()
        } else {
            format!("mistwood {status}")
        });
    }
    parse_token_response(&body, previous)
}

/// `Ok(None)` is a `401`.
async fn userinfo(access: &str) -> Result<Option<Profile>, String> {
    let url = format!("{}/oauth2/userinfo", env().issuer);
    let request = crate::http::client()
        .get(&url)
        .bearer_auth(access)
        .timeout(HTTP_TIMEOUT);
    let r = crate::http::logged_send("mistwood", "mistwood-auth", "GET", &url, request)
        .await
        .map_err(|e| e.to_string())?;
    match r.status().as_u16() {
        200 => parse_profile(&r.text().await.map_err(|e| e.to_string())?).map(Some),
        401 => Ok(None),
        status => Err(format!("mistwood {status}")),
    }
}

async fn renew(session: &mut Session, target: &str) -> Result<(), String> {
    let stored = session.stored.clone().ok_or("not signed in")?;
    let form = [
        ("grant_type", "refresh_token"),
        ("refresh_token", stored.refresh_token.as_str()),
        ("client_id", env().client_id),
        ("resource", RESOURCE),
    ];
    match token_request(&form, &stored.refresh_token).await {
        Ok(t) => {
            if t.refresh != stored.refresh_token {
                session.save(
                    target,
                    Stored {
                        refresh_token: t.refresh,
                        ..stored
                    },
                );
            }
            session.access = t.access;
            session.expires_at = now_ms() + t.expires_in * 1000;
            Ok(())
        }
        Err(e) if e == "invalid_grant" => {
            tracing::warn!(scope = "mistwood", "mistwood refresh refused; signing out");
            cred::delete(target);
            *session = Session {
                ended: true,
                ..Session::default()
            };
            Err(e)
        }
        Err(e) => Err(e),
    }
}

async fn fetch_profile(session: &mut Session, target: &str, force: bool) -> Result<(), String> {
    if force || session.access.is_empty() || now_ms() + 60_000 >= session.expires_at {
        renew(session, target).await?;
    }
    let profile = match userinfo(&session.access).await? {
        Some(p) => p,
        None => {
            renew(session, target).await?;
            userinfo(&session.access).await?.ok_or("unauthorized")?
        }
    };
    let refresh_token = session.stored.as_ref().ok_or("not signed in")?.refresh_token.clone();
    session.picture = profile.picture;
    let stored = Stored {
        refresh_token,
        name: profile.name,
        email: profile.email,
        picture: stored_picture(&session.picture).to_string(),
    };
    session.save(target, stored);
    Ok(())
}

#[tauri::command]
pub async fn account_status(app: AppHandle, state: State<'_, MistwoodState>) -> Result<AccountStatus, String> {
    let mut session = state.session.lock().await;
    session.load(&credential(&app));
    Ok(session.status())
}

#[tauri::command]
pub async fn account_refresh(
    app: AppHandle,
    state: State<'_, MistwoodState>,
    force: bool,
) -> Result<AccountStatus, String> {
    let target = credential(&app);
    let mut session = state.session.lock().await;
    session.load(&target);
    if session.stored.is_some() {
        let outcome = fetch_profile(&mut session, &target, force).await;
        session.stale = outcome.is_err();
        if let Err(e) = outcome {
            tracing::warn!(scope = "mistwood", err = %e, "mistwood check failed");
        }
    }
    Ok(session.status())
}

async fn bind_loopback() -> Result<TcpListener, String> {
    for _ in 0..5 {
        for port in PORTS {
            if let Ok(listener) = TcpListener::bind(("127.0.0.1", port)) {
                return Ok(listener);
            }
        }
        tokio::time::sleep(Duration::from_millis(50)).await;
    }
    tracing::warn!(scope = "mistwood", "mistwood loopback ports busy");
    Err("ports busy".into())
}

fn swap_cancel(state: &MistwoodState, next: Option<Arc<AtomicBool>>) {
    if let Ok(mut guard) = state.cancel.lock() {
        if let Some(prev) = guard.as_ref() {
            prev.store(true, Ordering::Relaxed);
        }
        *guard = next;
    }
}

async fn open_browser(url: &str) -> Result<(), String> {
    if !url.starts_with(env().issuer) {
        return Err("no sign-in in progress".into());
    }
    crate::open_url_async(url.to_string()).await
}

#[tauri::command]
pub async fn account_connect(app: AppHandle, state: State<'_, MistwoodState>) -> Result<AccountStatus, String> {
    if cfg!(not(windows)) {
        return Ok(AccountStatus::Unavailable);
    }
    let env = env();
    if env.client_id.is_empty() {
        return Err("not set up".into());
    }
    let cancel = Arc::new(AtomicBool::new(false));
    swap_cancel(&state, Some(cancel.clone()));
    let listener = bind_loopback().await?;
    let port = listener.local_addr().map_err(|e| e.to_string())?.port();
    let (verifier, challenge) = pkce_pair(random()?);
    let csrf = sign_in_state(port, &URL_SAFE_NO_PAD.encode(random::<16>()?));
    let url = authorize_url(env, &challenge, &csrf);
    *state.auth_url.lock().map_err(|e| e.to_string())? = url.clone();
    open_browser(&url).await?;

    let flag = cancel.clone();
    let (code, mut stream) =
        tauri::async_runtime::spawn_blocking(move || wait_for_code(&listener, &csrf, &flag, SIGN_IN_LIMIT))
            .await
            .map_err(|e| e.to_string())??;

    let signed_in = async {
        let form = [
            ("grant_type", "authorization_code"),
            ("code", code.as_str()),
            ("redirect_uri", env.redirect),
            ("client_id", env.client_id),
            ("code_verifier", verifier.as_str()),
            ("resource", RESOURCE),
        ];
        let tokens = token_request(&form, "").await?;
        if tokens.refresh.is_empty() {
            return Err("no refresh token".to_string());
        }
        let profile = userinfo(&tokens.access).await?.ok_or("unauthorized")?;
        Ok((tokens, profile))
    }
    .await;
    let (tokens, profile) = match signed_in {
        Ok(v) => v,
        Err(e) => {
            respond(&mut stream, &callback_page(false, "", "", ""));
            return Err(e);
        }
    };

    let mut session = state.session.lock().await;
    if cancel.load(Ordering::Relaxed) {
        respond(&mut stream, &callback_page(false, "", "", ""));
        return Err("cancelled".into());
    }
    *session = Session {
        access: tokens.access,
        expires_at: now_ms() + tokens.expires_in * 1000,
        picture: profile.picture.clone(),
        ..Session::default()
    };
    let stored = Stored {
        refresh_token: tokens.refresh,
        picture: stored_picture(&profile.picture).to_string(),
        name: profile.name,
        email: profile.email,
    };
    respond(
        &mut stream,
        &callback_page(true, "Mistwood", &stored.name, &stored.picture),
    );
    session.save(&credential(&app), stored);
    crate::logging::service_event("mistwood", "mistwood-oauth", "connected", None, None, false);
    Ok(session.status())
}

#[tauri::command]
pub async fn account_reopen_browser(state: State<'_, MistwoodState>) -> Result<(), String> {
    let url = state.auth_url.lock().map_err(|e| e.to_string())?.clone();
    open_browser(&url).await
}

#[tauri::command]
pub fn account_cancel_connect(state: State<'_, MistwoodState>) {
    swap_cancel(&state, None);
}

#[tauri::command]
pub async fn account_sign_out(app: AppHandle, state: State<'_, MistwoodState>) -> Result<AccountStatus, String> {
    swap_cancel(&state, None);
    let mut session = state.session.lock().await;
    cred::delete(&credential(&app));
    *session = Session::default();
    Ok(session.status())
}

#[tauri::command]
pub async fn account_open() -> Result<(), String> {
    crate::open_url_async(env().account.to_string()).await
}
