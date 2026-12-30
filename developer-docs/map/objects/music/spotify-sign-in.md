---
type: object
cluster: music
universe: live
status: verified
description: Spotify PKCE sign-in over a loopback redirect on port 8888, refresh token kept in Credential Manager
cites: [apps/desktop/src-tauri/src/spotify.rs, apps/desktop/src-tauri/src/lib.rs, apps/desktop/src/lib/modules/spotify.svelte.ts, apps/desktop/src/lib/modules/spotify.ts, apps/desktop/src/lib/platform/spotify.ts, apps/desktop/src/lib/pages/Music.svelte, apps/desktop/tests/unit/lib/modules/spotify.test.ts]
stamp: f2eda25dafcb
---

# Spotify sign-in

The PKCE loopback flow that links a Spotify account, and the Windows Credential Manager entry that keeps the refresh token. Product word: "Connect Spotify"; code: `spotify_connect`, `SpotifyAuthStatus`, `cred`.

## Why this shape

Wisp ships no client secret: PKCE with a loopback redirect needs none. The refresh token lives in the OS credential store, never in a file. The redirect port is fixed because Spotify's dashboard accepts only an explicit loopback port.

## Shape

- Constants: `BAKED_CLIENT_ID` from `option_env!` `apps/desktop/src-tauri/src/spotify.rs:12`; `REDIRECT_PORT` 8888 `:17`; `SCOPES` `:20-29`.
- PKCE: `pkce_pair` `:36-40`; `build_authorize_url` `:42-56`; CSRF `state` from 16 random bytes `:790`.
- Custom client id: must be 32 hex characters `:861-865`. A 403 from `/me` sets `needs_custom_client_id` `:890-898`.
- Loopback: binds `127.0.0.1:8888` with 5 retries `:754-787`. `wait_for_code` polls for 180 s `:558-602` and honours the cancel flag `:566`. `parse_callback_request` checks `state` in constant time `:62-80`, `:59`.
- Browser result page: `callback_page` escapes name and avatar `:477-556`.
- Token exchange: `token_request` `:632-643`; profile fetch `:811-840`.
- Credential Manager (Windows): target `com.wisp.app/spotify` `:358`; `save` `:365-380`; `load` `:382-393`; `delete` `:395-398`. Non-Windows `cred` returns an error on save `:401-414`.
- Event: `spotify-auth` with `{displayName, avatarUrl}` only `:912-915`.
- Commands: `spotify_status` `:745-752`, `spotify_connect` `:754-952`, `spotify_reopen_browser` `:919`, `spotify_cancel_connect` `:933-940`, `spotify_open_dashboard` `:928`, `spotify_disconnect` `:942-947`.
- Frontend: `connect`/`cancel` `apps/desktop/src/lib/modules/spotify.svelte.ts:168-182`; wrappers `apps/desktop/src/lib/platform/spotify.ts:54-72`; copy `connectFailure` `apps/desktop/src/lib/modules/spotify.ts:105-111`; the sign-in steps and phase in `apps/desktop/src/lib/pages/Music.svelte:13`, `:135-145`.

## Tokens

- Refresh token: Credential Manager only (`apps/desktop/src-tauri/src/spotify.rs:358-365`).
- Access token: held in memory in `Session` (`apps/desktop/src-tauri/src/spotify.rs:320-325`).
- No command returns a token. `SpotifyAuthStatus` has no token field (`apps/desktop/src-tauri/src/spotify.rs:262-270`). `Stored` derives `Serialize` (`:312`), but no registered command returns it (`apps/desktop/src-tauri/src/lib.rs:170-182`).

## Connected to

- **owns:** none
- **owned-by:** none
- **joins:** [spotify-web-api](spotify-web-api.md) (uses the session this flow creates); [music-page](music-page.md) (the sign-in UI).
- **looks-like-but-is-not:** the Windows sign-in for an app. This is a Spotify account link, and it is separate from SMTC.

## If you change this

- **Hits:** `SCOPES` (`apps/desktop/src-tauri/src/spotify.rs:19-28`), which need the user to consent again; `REDIRECT_PORT` and the Spotify dashboard redirect; `connectFailure` text that names port 8888 (`apps/desktop/src/lib/modules/spotify.ts:108`); the `Stored` blob format in Credential Manager; `apps/desktop/tests/unit/lib/modules/spotify.test.ts:100-106`.
- **Does not hit:** SMTC and the media store; lyrics.

## See

- Source: `apps/desktop/src-tauri/src/spotify.rs`
- Rules: `apps/desktop/src-tauri/AGENTS.md`
