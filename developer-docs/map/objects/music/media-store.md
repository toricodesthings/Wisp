---
type: object
cluster: music
universe: live
status: verified
description: Frontend media store (media.svelte.ts) and pure timing helpers (media.ts) for the SMTC session
cites: [apps/desktop/src/lib/modules/media.svelte.ts, apps/desktop/src/lib/modules/media.ts, apps/desktop/src/lib/platform/media.ts, apps/desktop/tests/unit/lib/modules/media.test.ts, apps/desktop/src-tauri/src/media.rs, apps/desktop/src/lib/island/Island.svelte, apps/desktop/src/lib/island/Shelf.svelte, apps/desktop/src/lib/pages/Home.svelte, apps/desktop/src/lib/ui/MusicBar.svelte, apps/desktop/src/lib/pages/Music.svelte, apps/desktop/src/lib/modules/spotify.svelte.ts]
stamp: 3b25d0282796
---

# Media store

The reactive store that holds the current SMTC session, its cover and "has music ever played", plus the pure helpers that place the playhead and pick the bottom slot.

## Why this shape

The store is the only place that turns the raw `media` event into UI state. Pure math lives in `media.ts` so it can be tested without Svelte. The store keeps the last session across renders and re-reads it once on start, so a page opened late still shows what is playing.

## Shape

- Pure helpers in `modules/media.ts`: `bottomSlot` `:6-10`, `currentPosition` `:12-22`, `trackTiming` `:31-40`, `trackHash` `:44-63`.
- Store state (`$state`): session, everPlayed, startedAt, cover URL and colour: `apps/desktop/src/lib/modules/media.svelte.ts:29-35`.
- `everPlayed` is persisted under `wisp.everPlayed` in localStorage: `apps/desktop/src/lib/modules/media.svelte.ts:13`, read `:15-21`, written `:23-27`.
- `applyMedia` handles each payload: records the stop edge and the start edge (`startedAt`), and refreshes the cover when `coverId` changes: `apps/desktop/src/lib/modules/media.svelte.ts:82-88`.
- Initial read: `currentMedia()` on load, applied if no event has arrived: `apps/desktop/src/lib/modules/media.svelte.ts:90-93`.
- Cover refresh: fetches blob via `cover()`, revokes the old object URL, and extracts the dominant colour from a 1x1 canvas: `apps/desktop/src/lib/modules/media.svelte.ts:53-69`, `:38-51`.
- Optimistic seek: the store moves its own position before the backend answers: `apps/desktop/src/lib/modules/media.svelte.ts:128-136`.
- Platform wrappers `onMedia`, `currentMedia`, `control`, `seek`, `cover` over `media` / `media_*`: `apps/desktop/src/lib/platform/media.ts:24-67`. Errors go to `createLogger("platform:media")`: `apps/desktop/src/lib/platform/media.ts:5`.

## Connected to

- **owns:** none
- **owned-by:** none
- **joins:** [smtc-session](smtc-session.md) (the event and commands); [playback-merge](playback-merge.md) (merges this session with Spotify data).
- **looks-like-but-is-not:** [playback-merge](playback-merge.md). `media.session` is the raw SMTC session. Pages read `mergePlaybackSource(media.session, spotify.player)` for the merged view.

## If you change this

- **Hits:** `MediaPayload` in `apps/desktop/src/lib/platform/media.ts:7-20` (must match `smtc-session`); `tests/unit/lib/modules/media.test.ts` (bottomSlot, currentPosition, trackTiming, trackHash parity); `trackHash` must stay byte-identical with `apps/desktop/src-tauri/src/media.rs:56-78`; consumers `apps/desktop/src/lib/island/Island.svelte:19`, `apps/desktop/src/lib/island/Shelf.svelte:6`, `apps/desktop/src/lib/pages/Home.svelte:6`, `apps/desktop/src/lib/ui/MusicBar.svelte:4`, `apps/desktop/src/lib/pages/Music.svelte:10`.
- **Does not hit:** `spotify.svelte.ts`. The media store only knows SMTC; the Spotify store is separate.

## See

- Source: `apps/desktop/src/lib/modules/media.svelte.ts`
- Rules: `apps/desktop/AGENTS.md`
