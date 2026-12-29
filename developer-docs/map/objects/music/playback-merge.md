---
type: object
cluster: music
universe: live
status: verified
description: mergePlaybackSource: one Playback view from SMTC plus Spotify, and the playlist and shelf helpers
cites: [apps/desktop/src/lib/modules/spotify.ts, apps/desktop/src/lib/platform/spotify.ts, apps/desktop/src/lib/platform/media.ts, apps/desktop/tests/unit/lib/modules/spotify.test.ts, apps/desktop/src/lib/pages/Music.svelte, apps/desktop/src/lib/ui/MusicBar.svelte, apps/desktop/src/lib/modules/spotify.svelte.ts, apps/desktop/src/lib/modules/lyrics.svelte.ts]
stamp: 7af14ad6746c
---

# Playback merge

One `Playback` object the Music page and the Home music bar both render, built from the local SMTC session and the Spotify snapshot. Product word: "now playing"; code: `Playback`, `mergePlaybackSource`.

## Why this shape

SMTC is the real-time clock when it exists. Spotify adds what SMTC lacks (liked, shuffle, repeat, queue) and backfills a timeline when SMTC reports zero duration. One function decides the precedence, so no component re-derives it.

## Shape

- `Playback` type: `apps/desktop/src/lib/modules/spotify.ts:5-14`.
- `mergePlaybackSource(smtc, remote)`: `apps/desktop/src/lib/modules/spotify.ts:81-84`.
  - SMTC wins for position and clock: `:44-57`.
  - Remote data attaches only when the SMTC title matches (`same` at `:16`, `:42`).
  - Remote duration takes over only when SMTC duration is 0: `:18-27`.
  - With no SMTC session, the remote player alone becomes origin `"spotify"`: `:58-77`.
- Shelf helpers: `dedupeRecentCards` `:100`, `quickResumeCards` `:102-103`, `sortPlaylists` `:118-123` (Liked Songs stays first), `filterTracks` `:125-130` (ignores case and accents), `opensList` `:132`.
- Sign-in copy: `connectFailure` `:105-111` returns one calm sentence, or null for a user cancel.
- Shared types: `SpotifyCard`, `SpotifyPlayer` in `apps/desktop/src/lib/platform/spotify.ts:25-51`; `MediaPayload` in `apps/desktop/src/lib/platform/media.ts:7-20`.

## Connected to

- **owns:** none
- **owned-by:** none
- **joins:** [smtc-session](smtc-session.md) (input `MediaPayload`); [spotify-web-api](spotify-web-api.md) (input `SpotifyPlayer`); consumers [music-page](music-page.md) (`apps/desktop/src/lib/pages/Music.svelte:74`) and [music-bar](music-bar.md) (`apps/desktop/src/lib/ui/MusicBar.svelte:25`).
- **looks-like-but-is-not:** [media-store](media-store.md). The store holds the raw SMTC session; this module produces the merged view.

## If you change this

- **Hits:** the `Playback` type (consumed by `apps/desktop/src/lib/pages/Music.svelte` and `apps/desktop/src/lib/ui/MusicBar.svelte`); `apps/desktop/tests/unit/lib/modules/spotify.test.ts:60-91` (SMTC plus Spotify precedence); `apps/desktop/src/lib/pages/Music.svelte:224`, which passes `sourceApp` from `Playback` into `lyrics.load` (`apps/desktop/src/lib/modules/lyrics.svelte.ts:25`).
- **Does not hit:** the Spotify Web API calls in `spotify.svelte.ts`; the merge takes already-fetched data.

## See

- Source: `apps/desktop/src/lib/modules/spotify.ts`
- Rules: `apps/desktop/AGENTS.md`
