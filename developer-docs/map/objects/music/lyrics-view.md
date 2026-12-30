---
type: object
cluster: music
universe: live
status: verified
description: Client side of lyrics: LRC parsing, active-line lookup, the fetch gate and the lyrics store
cites: [apps/desktop/src/lib/modules/lyrics.ts, apps/desktop/src/lib/modules/lyrics.svelte.ts, apps/desktop/src/lib/modules/spotify.ts, apps/desktop/src/lib/pages/Music.svelte, apps/desktop/tests/unit/lib/modules/lyrics.test.ts, apps/desktop/src-tauri/src/lyrics.rs]
stamp: 5ec8be241113
---

# Lyrics view

The pure LRC parser, the "which line is sung now" lookup, the rule that decides whether a track is worth a lyrics request, and the store that keeps the current lyrics. Product word: "lyrics"; code: `parseLrc`, `activeLineIndex`, `canFetchLyrics`, `lyrics`.

## Why this shape

Parsing and the active-line search are pure functions, so they are tested without the UI. The fetch gate stops browsers and video players from sending non-music titles to the lyric providers. The store de-duplicates requests by a key of title, artist and seconds, so a repeated render does not refetch.

## Shape

- `parseLrc` `apps/desktop/src/lib/modules/lyrics.ts:30-44`: 2 and 3 digit fractions, multiple timestamps per line, `[offset]` in either direction, a leading "♪" for long gaps (GAP 10 s, `:3`, `:20-29`).
- `activeLineIndex` `:47-59`: binary search for the last line at or before the position.
- `canFetchLyrics` `:83-95`: needs a title and artist, rejects tracks over 20 min (`:81`, `:91`), and rejects browser or video sources without an album (`NON_MUSIC_SOURCES` `:61-79`, `:93`).
- Store `modules/lyrics.svelte.ts`: `load` `:25-51`. Same key returns early `:33-34`. A null result sets kind `"offline"` and clears the key `:42-45`. Synced text is parsed; plain text is split into lines `:47-49`.
- Page gate: lyrics only load when `settings.lyrics` is on `apps/desktop/src/lib/pages/Music.svelte:218`, debounced 350 ms `:226`. The active line is `activeLineIndex(lyrics.lines, posMs)` `:107`.

## Connected to

- **owns:** none
- **owned-by:** none
- **joins:** [lyrics-lookup](lyrics-lookup.md) (the payload); [music-page](music-page.md) (renders lines and triggers load).
- **looks-like-but-is-not:** the LRC file itself. Nothing is saved on disk here; the cache lives in [lyrics-lookup](lyrics-lookup.md).

## If you change this

- **Hits:** `apps/desktop/tests/unit/lib/modules/lyrics.test.ts` (parser, offset, gaps, active line, gate); `NON_MUSIC_SOURCES` and `MAX_SONG_MS` (TS-only gate); the `sourceApp` it reads is set by the merge in `apps/desktop/src/lib/modules/spotify.ts:50` ([playback-merge](playback-merge.md)); the Music page lyric view.
- **Does not hit:** `lyrics.rs`. The parser is client-side and reads whatever text the backend returns.

## See

- Source: `apps/desktop/src/lib/modules/lyrics.ts`
- Rules: `apps/desktop/AGENTS.md`
