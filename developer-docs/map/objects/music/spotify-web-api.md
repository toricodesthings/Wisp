---
type: object
cluster: music
universe: live
status: verified
description: Spotify Web API client in Rust (token refresh, 429 breaker) and the spotify playback store
cites: [apps/desktop/src-tauri/src/spotify.rs, apps/desktop/src-tauri/src/lib.rs, apps/desktop/src/lib/modules/spotify.svelte.ts, apps/desktop/src/lib/platform/spotify.ts, apps/desktop/src/lib/pages/Music.svelte, apps/desktop/src/lib/ui/MusicBar.svelte, apps/desktop/tests/unit/lib/modules/spotify.test.ts]
stamp: 2533126104b8
---

# Spotify Web API

The Rust client for Spotify's Web API: token refresh, a rate-limit breaker, the player snapshot, transport, library, playlists and search. The UI store `spotify.svelte.ts` drives it. Product word: "Spotify"; code: `SpotifyState`, `SpotifyCmd`, `spotify.player`.

## Why this shape

Every API call runs in Rust, so the bearer token never reaches the UI. A single `call()` owns the rate-limit breaker and the one 401 retry. The UI decides when to sync (throttled); Rust decides how to talk to Spotify.

## Shape

- State: `SpotifyState` `apps/desktop/src-tauri/src/spotify.rs:330-337`. `Session` (`:322-327`) sits under an async mutex (`:331`).
- Token refresh under the session lock, when under 60 s from expiry: `access` `apps/desktop/src-tauri/src/spotify.rs:676-718`. Rotated refresh token saved back `:692-702`. `invalid_grant` clears the session `:707-715`.
- One call: `call` `apps/desktop/src-tauri/src/spotify.rs:721-791`. 429 sets `blocked_until` from `Retry-After` (default 30 s, cap 3600 s) `:761-778`, `parse_rate_limit` `:115-124`. A 401 retries once after refresh `:779-786`.
- Player snapshot: `spotify_sync_player` `:1007-1076`. Liked state and queue are cached 45 s in `PlayerExtras` `:188-219`. The snapshot feeds `waveform::backfill_timeline` `:1059`.
- Transport: `spotify_transport` `:1093-1145`. Validates the URI `:1095-1102`. Clears the extras cache `:1103-1106`. Repeat mode is whitelisted `:1130-1133`. A 404 or PREMIUM_REQUIRED falls back to opening the URI `:1140-1142`.
- Other commands: `spotify_toggle_saved` `:1079-1091`; `spotify_browse` (recent, playlists with Liked Songs first, queue) `:1147-1188`; `spotify_playlist` (500-track cap) `:1190-1211`; `spotify_search` `:1213-1223`.
- Types: `SpotifyCard` `:128-137`; `SpotifyPlayerSnapshot` `:276-291`; `SpotifyCmd` `:295-304`.
- Store: `modules/spotify.svelte.ts`. `sync` throttled by `SYNC_GAP` 60 s `:11`, `:201-211`. `loadShelf` `:212-232` uses TTLs playlists 5 min `:9` and recent 2 min `:10`; the shelf is persisted to localStorage (`:8`, `writeShelf` `:32-36`). `transport` moves position optimistically `:233-245` and re-syncs 600 ms later `:241`. `query` debounce 320 ms `:294`, search cache of 20 `:291`. `openList` cache by snapshot id `:150-165`.
- Polling from the page: `syncSpotify` in `apps/desktop/src/lib/pages/Music.svelte:192-214`, every 8 s or 20 s `:208`.

## Tokens

Bearer tokens are built inside `call` (`apps/desktop/src-tauri/src/spotify.rs:721-724`). Commands return cards, snapshots and status only.

## Connected to

- **owns:** none
- **owned-by:** none
- **joins:** [spotify-sign-in](spotify-sign-in.md) (supplies the session); [playback-merge](playback-merge.md) (consumes `SpotifyPlayer`); [music-page](music-page.md) and [music-bar](music-bar.md) (issue transport and seek).
- **looks-like-but-is-not:** [smtc-session](smtc-session.md). Spotify's snapshot can lag SMTC, and the merge decides which clock wins.

## If you change this

- **Hits:** `SpotifyCmd` in `apps/desktop/src-tauri/src/spotify.rs:295-304` against the TS union `apps/desktop/src/lib/platform/spotify.ts:42-50`; the registrations in `apps/desktop/src-tauri/src/lib.rs:170-182`; the transport switch in `apps/desktop/src/lib/pages/Music.svelte:230-240` and `apps/desktop/src/lib/ui/MusicBar.svelte:46-50`; `apps/desktop/tests/unit/lib/modules/spotify.test.ts`.
- **Does not hit:** the lyrics lookup, which uses no Spotify data; the waveform capture.

## See

- Source: `apps/desktop/src-tauri/src/spotify.rs`
- Rules: `apps/desktop/src-tauri/AGENTS.md`
