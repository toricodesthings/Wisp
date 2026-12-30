use base64::{Engine, engine::general_purpose::URL_SAFE_NO_PAD};
use reqwest::Url;
use serde_json::Value;
use sha2::{Digest, Sha256};
use std::io::{Read, Write};
use std::net::TcpListener;
use std::sync::atomic::{AtomicBool, Ordering};
use std::time::Duration;

pub fn pkce_challenge(verifier: &str) -> String {
    URL_SAFE_NO_PAD.encode(Sha256::digest(verifier.as_bytes()))
}

pub fn pkce_pair(random: [u8; 32]) -> (String, String) {
    let verifier = URL_SAFE_NO_PAD.encode(random);
    let challenge = pkce_challenge(&verifier);
    (verifier, challenge)
}

fn constant_time_eq(a: &str, b: &str) -> bool {
    a.len() == b.len() && a.bytes().zip(b.bytes()).fold(0, |acc, (x, y)| acc | (x ^ y)) == 0
}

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

#[cfg(windows)]
pub mod cred {
    use serde::{Serialize, de::DeserializeOwned};
    use windows::Win32::Security::Credentials::{
        CRED_PERSIST_LOCAL_MACHINE, CRED_TYPE_GENERIC, CREDENTIALW, CredDeleteW, CredFree, CredReadW, CredWriteW,
    };
    use windows::core::{PCWSTR, PWSTR};

    const MAX_BLOB: usize = 2560;

    use crate::wide;

    pub fn save<T: Serialize>(target: &str, stored: &T) -> Result<(), String> {
        let mut blob = serde_json::to_vec(stored).map_err(|e| e.to_string())?;
        if blob.len() > MAX_BLOB {
            return Err("credential too large".into());
        }
        let mut name = wide(target);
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

    pub fn load<T: DeserializeOwned>(target: &str) -> Option<T> {
        let name = wide(target);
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

    pub fn delete(target: &str) {
        let name = wide(target);
        let _ = unsafe { CredDeleteW(PCWSTR(name.as_ptr()), CRED_TYPE_GENERIC, None) };
    }
}

#[cfg(not(windows))]
pub mod cred {
    use serde::{Serialize, de::DeserializeOwned};

    pub fn save<T: Serialize>(_: &str, _: &T) -> Result<(), String> {
        Err("Sign-in needs Windows".into())
    }

    pub fn load<T: DeserializeOwned>(_: &str) -> Option<T> {
        None
    }

    pub fn delete(_: &str) {}
}

pub fn random<const N: usize>() -> Result<[u8; N], String> {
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

pub fn callback_page(ok: bool, service: &str, name: &str, avatar: &str) -> String {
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
            format!("{service} connected"),
            "You can close this tab and return to Wisp.",
            r#"<circle class="draw ring" cx="19" cy="19" r="17.4"/><path class="draw tick" d="M13 19.5l4 4 8-9"/>"#,
        )
    } else {
        (
            "denied",
            EYES_NEUTRAL,
            "Connection cancelled".to_string(),
            "Nothing was saved. Try again from Wisp anytime.",
            r#"<circle cx="19" cy="19" r="8"/><path d="M19 15v4.5M19 23h.01"/>"#,
        )
    };
    let who = if ok {
        let pic = if avatar.starts_with("https://") {
            format!(r#"<img class="avatar" src="{}" alt="">"#, esc(avatar))
        } else {
            let initial = name
                .chars()
                .next()
                .or_else(|| service.chars().next())
                .unwrap_or('W')
                .to_uppercase()
                .to_string();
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
    limit: Duration,
) -> Result<(String, std::net::TcpStream), String> {
    listener.set_nonblocking(true).map_err(|e| e.to_string())?;
    let deadline = std::time::Instant::now() + limit;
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
                        respond(&mut stream, &callback_page(false, "", "", ""));
                        return Err(e);
                    }
                }
            }
            Err(e) if e.kind() == std::io::ErrorKind::WouldBlock => std::thread::sleep(Duration::from_millis(50)),
            Err(e) => return Err(e.to_string()),
        }
    }
}

pub fn respond(stream: &mut std::net::TcpStream, html: &str) {
    let head = format!(
        "HTTP/1.1 200 OK\r\nContent-Type: text/html; charset=utf-8\r\nContent-Length: {}\r\nConnection: close\r\n\r\n",
        html.len()
    );
    let _ = stream.write_all(head.as_bytes());
    let _ = stream.write_all(html.as_bytes());
}
