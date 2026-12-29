---
type: process
status: verified
description: Lyrics fetch: gate, de-dupe, cache check, LRCLIB then NetEase, cache write, parse and render
consumes: [../objects/music/lyrics-lookup.md, ../objects/music/lyrics-view.md, ../objects/music/playback-merge.md]
produces: [../objects/music/music-page.md]
cites: [apps/desktop/src-tauri/src/lyrics.rs, apps/desktop/src/lib/modules/lyrics.svelte.ts, apps/desktop/src/lib/modules/lyrics.ts, apps/desktop/src/lib/platform/lyrics.ts, apps/desktop/src/lib/pages/Music.svelte, apps/desktop/tests/unit/lib/modules/lyrics.test.ts]
stamp: 83acd3d1974b
---

# Lyrics fetch

A track that passes the gate asks the backend once for lyrics; the answer is cached and parsed for the page.

## Input → Movement → Output

The Music page hands the playing track to the lyrics store. The store gates it, de-dupes it, and calls `fetch_lyrics`. Rust checks the cache, runs the provider waterfall, and returns a payload. The store parses synced text into lines the page highlights.

## Why this shape

A cache hit and a single-flight run keep one request per track even when renders repeat. Only a conclusive answer is cached; an offline result is never remembered as "no lyrics".

## Steps

1. `syncLyrics` after 350 ms, only when `settings.lyrics` is on `apps/desktop/src/lib/pages/Music.svelte:216-228`.
2. `lyrics.load` gates with `canFetchLyrics` `apps/desktop/src/lib/modules/lyrics.svelte.ts:25-33`, `apps/desktop/src/lib/modules/lyrics.ts:84-96`; de-dupes by key `:44-45`.
3. `fetchLyrics` invokes `fetch_lyrics` `apps/desktop/src/lib/platform/lyrics.ts:8-26` (the `invoke` is at `:16`).
4. Rust: cache hit or single-flight `apps/desktop/src-tauri/src/lyrics.rs:560-589`, `:71-90`, `:92-102`.
5. Waterfall: LRCLIB `:436-454`; NetEase if not settled `:499-539`; `better` keeps the higher rank `:541-558`, `:329-335`.
6. Cache write and debounced save `apps/desktop/src-tauri/src/lyrics.rs:78-86`, `:104-129`.
7. Store sets `kind` and parses synced text with `parseLrc` `apps/desktop/src/lib/modules/lyrics.svelte.ts:48-50`, `apps/desktop/src/lib/modules/lyrics.ts:31-45`; the page picks the active line `apps/desktop/src/lib/pages/Music.svelte:107`.

## If you change this

- **Hits:** the `Kind` enum on both sides (`apps/desktop/src-tauri/src/lyrics.rs:19-26`, `apps/desktop/src/lib/platform/lyrics.ts:6`); `apps/desktop/tests/unit/lib/modules/lyrics.test.ts`; the cache file format.
- **Does not hit:** the SMTC session; the visualizer.

## See

- Objects: [lyrics-lookup](../objects/music/lyrics-lookup.md), [lyrics-view](../objects/music/lyrics-view.md), [music-page](../objects/music/music-page.md)
- Source: `apps/desktop/src-tauri/src/lyrics.rs`
