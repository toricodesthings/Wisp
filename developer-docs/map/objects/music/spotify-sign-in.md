---
type: object
cluster: music
universe: live
status: verified
description: Spotify PKCE sign-in over a loopback redirect on port 8888, refresh token kept in Credential Manager
cites: [apps/desktop/src-tauri/src/spotify.rs, apps/desktop/src-tauri/src/lib.rs, apps/desktop/src/lib/modules/spotify.svelte.ts, apps/desktop/src/lib/modules/spotify.ts, apps/desktop/src/lib/platform/spotify.ts, apps/desktop/src/lib/pages/Music.svelte, apps/desktop/tests/unit/lib/modules/spotify.test.ts, apps/desktop/src-tauri/src/oauth.rs]
stamp: d5f1f1fc8a07
---

# Spotify sign-in

The PKCE loopback flow that links a Spotify account, and the Windows Credential Manager entry that keeps the refresh token. Product word: "Connect Spotify"; code: `spotify_connect`, `SpotifyAuthStatus`, `cred`.

## Why this shape

Wisp ships no client secret: PKCE with a loopback redirect needs none. The refresh token lives in the OS credential store, never in a file. The redirect port is fixed because Spotify's dashboard accepts only an explicit loopback port.

## Shape

- Constants: `BAKED_CLIENT_ID` from `option_env!` `apps/desktop/src-tauri/src/spotify.rs:11`; `REDIRECT_PORT` 8888 `:19`; `SCOPES` `:22-31`.
- Shared with Mistwood sign-in in `apps/desktop/src-tauri/src/oauth.rs`: PKCE, callback parsing, the result page, the wait loop and `cred`.
- PKCE: `pkce_pair` `apps/desktop/src-tauri/src/oauth.rs:14-18`; `build_authorize_url` `apps/desktop/src-tauri/src/spotify.rs:34-48`; CSRF `state` from 16 random bytes `:495`.
- Custom client id: must be 32 hex characters `apps/desktop/src-tauri/src/spotify.rs:539-547`. A 403 from `/me` sets `needs_custom_client_id` `:596-604`.
- Loopback: binds `127.0.0.1:8888` with 5 retries `apps/desktop/src-tauri/src/spotify.rs:459-481`. `wait_for_code` polls `apps/desktop/src-tauri/src/oauth.rs:255-300` for up to 180 s (`apps/desktop/src-tauri/src/spotify.rs:14`) and honours the cancel flag `apps/desktop/src-tauri/src/oauth.rs:264`. `parse_callback_request` checks `state` in constant time `:24-42`, `:20-22`.
- Browser result page: `callback_page` escapes name and avatar `apps/desktop/src-tauri/src/oauth.rs:168-253`.
- Token exchange: `token_request` `:337-348`; profile fetch `:517-546`.
- Credential Manager (Windows): target `com.wisp.app/spotify` `apps/desktop/src-tauri/src/spotify.rs:16`; generic `save` `apps/desktop/src-tauri/src/oauth.rs:74`, `load` `:91`, `delete` `:104`. Non-Windows `cred` returns an error on save `:111-123`.
- Event: `spotify-auth` with `{displayName, avatarUrl}` only `:618-621`.
- Commands: `spotify_status` `apps/desktop/src-tauri/src/spotify.rs:450-457`, `spotify_connect` `:561-623`, `spotify_reopen_browser` `:625`, `spotify_cancel_connect` `:639-646`, `spotify_open_dashboard` `:634`, `spotify_disconnect` `:648-653`.
- Frontend: `connect`/`cancel` `apps/desktop/src/lib/modules/spotify.svelte.ts:168-182`; wrappers `apps/desktop/src/lib/platform/spotify.ts:54-72`; copy `connectFailure` `apps/desktop/src/lib/modules/spotify.ts:105-111`; the sign-in steps and phase in `apps/desktop/src/lib/pages/Music.svelte:13`, `:135-145`.

## Tokens

- Refresh token: Credential Manager only (`apps/desktop/src-tauri/src/spotify.rs:16`, `:607`).
- Access token: held in memory in `Session` (`apps/desktop/src-tauri/src/spotify.rs:270-275`).
- No command returns a token. `SpotifyAuthStatus` has no token field (`apps/desktop/src-tauri/src/spotify.rs:212-220`). `Stored` derives `Serialize` (`:262`), but no registered command returns it (`apps/desktop/src-tauri/src/lib.rs:173-184`).

## Connected to

- **owns:** none
- **owned-by:** none
- **joins:** [spotify-web-api](spotify-web-api.md) (uses the session this flow creates); [music-page](music-page.md) (the sign-in UI).
- **looks-like-but-is-not:** the Windows sign-in for an app. This is a Spotify account link, and it is separate from SMTC.

## If you change this

- **Hits:** `SCOPES` (`apps/desktop/src-tauri/src/spotify.rs:21-30`), which need the user to consent again; `REDIRECT_PORT` and the Spotify dashboard redirect; `connectFailure` text that names port 8888 (`apps/desktop/src/lib/modules/spotify.ts:108`); the `Stored` blob format in Credential Manager; `apps/desktop/tests/unit/lib/modules/spotify.test.ts:100-106`.
- **Does not hit:** SMTC and the media store; lyrics.

## See

- Source: `apps/desktop/src-tauri/src/spotify.rs`
- Rules: `apps/desktop/src-tauri/AGENTS.md`
