---
type: object
cluster: music
universe: live
status: verified
description: Spotify Web API client in Rust (token refresh, 429 breaker) and the spotify playback store
cites: [apps/desktop/src-tauri/src/spotify.rs, apps/desktop/src-tauri/src/lib.rs, apps/desktop/src/lib/modules/spotify.svelte.ts, apps/desktop/src/lib/platform/spotify.ts, apps/desktop/src/lib/pages/Music.svelte, apps/desktop/src/lib/ui/MusicBar.svelte, apps/desktop/tests/unit/lib/modules/spotify.test.ts]
stamp: ff2f0c746e7a
---

# Spotify Web API

The Rust client for Spotify's Web API: token refresh, a rate-limit breaker, the player snapshot, transport, library, playlists and search. The UI store `spotify.svelte.ts` drives it. Product word: "Spotify"; code: `SpotifyState`, `SpotifyCmd`, `spotify.player`.

## Why this shape

Every API call runs in Rust, so the bearer token never reaches the UI. A single `call()` owns the rate-limit breaker and the one 401 retry. The UI decides when to sync (throttled); Rust decides how to talk to Spotify.

## Shape

- State: `SpotifyState` `apps/desktop/src-tauri/src/spotify.rs:278-285`. `Session` (`:270-275`) sits under an async mutex (`:279`).
- Token refresh under the session lock, when under 60 s from expiry: `access` `apps/desktop/src-tauri/src/spotify.rs:350-392`. Rotated refresh token saved back `:366-376`. `invalid_grant` clears the session `:381-389`.
- One call: `call` `apps/desktop/src-tauri/src/spotify.rs:394-443`. 429 sets `blocked_until` from `Retry-After` (default 30 s, cap 3600 s) `:413-430`, `parse_rate_limit` `:63-72`. A 401 retries once after refresh `:431-438`.
- Player snapshot: `spotify_sync_player` `:659-728`. Liked state and queue are cached 45 s in `PlayerExtras` `:136-167`. The snapshot feeds `waveform::backfill_timeline` `:711`.
- Transport: `spotify_transport` `:745-797`. Validates the URI `:747-754`. Clears the extras cache `:755-758`. Repeat mode is whitelisted `:782-785`. A 404 or PREMIUM_REQUIRED falls back to opening the URI `:792-794`.
- Other commands: `spotify_toggle_saved` `:731-743`; `spotify_browse` (recent, playlists with Liked Songs first, queue) `:799-840`; `spotify_playlist` (500-track cap) `:842-863`; `spotify_search` `:865-875`.
- Types: `SpotifyCard` `:76-85`; `SpotifyPlayerSnapshot` `:224-239`; `SpotifyCmd` `:243-252`.
- Store: `modules/spotify.svelte.ts`. `sync` throttled by `SYNC_GAP` 60 s `:11`, `:199-209`. `loadShelf` `:210-230` uses TTLs playlists 5 min `:9` and recent 2 min `:10`; the shelf is persisted to localStorage (`:8`, `writeShelf` `:32-36`). `transport` moves position optimistically `:232-244` and re-syncs 600 ms later `:240`. `query` debounce 320 ms `:292`, search cache of 20 `:289`. `openList` cache by snapshot id `:149-164`.
- Polling from the page: `syncSpotify` in `apps/desktop/src/lib/pages/Music.svelte:192-214`, every 8 s or 20 s `:208`.

## Tokens

Bearer tokens are built inside `call` (`apps/desktop/src-tauri/src/spotify.rs:394-397`). Commands return cards, snapshots and status only.

## Connected to

- **owns:** none
- **owned-by:** none
- **joins:** [spotify-sign-in](spotify-sign-in.md) (supplies the session); [playback-merge](playback-merge.md) (consumes `SpotifyPlayer`); [music-page](music-page.md) and [music-bar](music-bar.md) (issue transport and seek).
- **looks-like-but-is-not:** [smtc-session](smtc-session.md). Spotify's snapshot can lag SMTC, and the merge decides which clock wins.

## If you change this

- **Hits:** `SpotifyCmd` in `apps/desktop/src-tauri/src/spotify.rs:243-252` against the TS union `apps/desktop/src/lib/platform/spotify.ts:42-50`; the registrations in `apps/desktop/src-tauri/src/lib.rs:173-184`; the transport switch in `apps/desktop/src/lib/pages/Music.svelte:230-240` and `apps/desktop/src/lib/ui/MusicBar.svelte:46-50`; `apps/desktop/tests/unit/lib/modules/spotify.test.ts`.
- **Does not hit:** the lyrics lookup, which uses no Spotify data; the waveform capture.

## See

- Source: `apps/desktop/src-tauri/src/spotify.rs`
- Rules: `apps/desktop/src-tauri/AGENTS.md`
