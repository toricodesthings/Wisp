---
type: process
status: verified
description: Spotify PKCE sign-in: loopback callback, code exchange, profile, Credential Manager save, status event
consumes: [../objects/music/spotify-sign-in.md]
produces: [../objects/music/spotify-web-api.md, ../objects/music/music-page.md]
cites: [apps/desktop/src-tauri/src/spotify.rs, apps/desktop/src/lib/modules/spotify.svelte.ts, apps/desktop/src/lib/platform/spotify.ts, apps/desktop/src/lib/modules/spotify.ts, apps/desktop/tests/unit/lib/modules/spotify.test.ts]
stamp: 1fbc04e5253b
---

# Spotify sign-in

The user opens the browser, Spotify redirects to a loopback port, and Rust exchanges the code for tokens and stores the refresh token.

## Input → Movement → Output

The page calls `spotify_connect`, which opens the authorize URL and waits on `127.0.0.1:8888`. The redirect carries a code that Rust trades for tokens. The refresh token goes to Credential Manager and the UI receives only a status.

## Why this shape

The `state` value is checked in constant time before any code is used, so a forged redirect is rejected. Tokens are not returned to the UI. A cancel or a busy port becomes one calm sentence rather than an error dialog.

## Steps

1. Page calls `spotify.connect` → `api.connect` `apps/desktop/src/lib/modules/spotify.svelte.ts:168-178` → `spotify_connect` `apps/desktop/src/lib/platform/spotify.ts:55`.
2. Rust validates a custom client id and binds port 8888 with retries `apps/desktop/src-tauri/src/spotify.rs:861-888`; generates PKCE and state `:789-791`; opens the URL `:792`.
3. `wait_for_code` polls for the redirect for up to 180 s and checks `state` `apps/desktop/src-tauri/src/spotify.rs:558-602`, `:62-80`.
4. Code exchanged at `token_request` `apps/desktop/src-tauri/src/spotify.rs:881-888`, `:632-643`.
5. `/me` fetched; a 403 asks for a custom client id `:812-852`.
6. Refresh token saved to Credential Manager `:900-901`; the browser gets the result page `:902-905`; the `spotify-auth` event carries the name and avatar `:912-915`.
7. The UI maps errors through `connectFailure` `apps/desktop/src/lib/modules/spotify.ts:105-111`.

## If you change this

- **Hits:** `SCOPES`, `REDIRECT_PORT` (`apps/desktop/src-tauri/src/spotify.rs:17-28`); the Spotify dashboard redirect; `connectFailure` copy; `apps/desktop/tests/unit/lib/modules/spotify.test.ts:100-106`.
- **Does not hit:** the waveform; lyrics; SMTC.

## See

- Objects: [spotify-sign-in](../objects/music/spotify-sign-in.md), [spotify-web-api](../objects/music/spotify-web-api.md), [music-page](../objects/music/music-page.md)
- Source: `apps/desktop/src-tauri/src/spotify.rs`
