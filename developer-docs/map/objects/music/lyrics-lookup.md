---
type: object
cluster: music
universe: live
status: verified
description: Rust lyrics waterfall (LRCLIB then NetEase) with single-flight and a debounced disk cache
cites: [apps/desktop/src-tauri/src/lyrics.rs, apps/desktop/src-tauri/tests/lyrics.rs, apps/desktop/src/lib/platform/lyrics.ts, apps/desktop/src/lib/modules/lyrics.svelte.ts, apps/desktop/tests/unit/lib/modules/lyrics.test.ts]
stamp: fe0ac45805fb
---

# Lyrics lookup

The backend that finds lyrics for a track: a query cleaner, two providers in order, a cache keyed by track, and one shared lookup per key. Product word: "lyrics"; code: `fetch_lyrics`, `LyricsCache`, `LyricsPayload`.

## Why this shape

LRCLIB answers first because it is open and has synced lyrics. NetEase is the fallback for tracks LRCLIB lacks. The cache stores misses too, with a shorter TTL, so a missing song is not searched again on every skip. Only inconclusive lookups skip the cache, so a network blip is never remembered as "no lyrics".

## Shape

- Command: `fetch_lyrics` `apps/desktop/src-tauri/src/lyrics.rs:560-589`. Cache file `lyrics_cache.json` in the app cache dir `:571-576`. Failure is the string `"offline"` `:585`.
- Single-flight per key: `LyricsCache::get_or_fetch` `:71-90`, merged through `http::Singleflight` `:89`.
- Cache: cap 500 entries `:11`; hit TTL 30 days `:12`; miss TTL 24 h `:13`; `cache_get` `:350-358`; `cache_put` `:360-366`. Save debounced 2 s, last writer wins `:56`, `:104-129`.
- Key: normalised title, artist and whole seconds `:341-348`.
- Query cleaner: strips edition noise in brackets and " - Topic", keeps the primary artist: `clean_track_query` `:185-196`, `NOISE` `:14-17`.
- Waterfall: `waterfall` `:541-558`. LRCLIB first `:436-454` (exact `/api/get` when an album is known, then `/api/search`). A 429 blocks LRCLIB for `retry-after` `:372-388`. A settled answer (synced or instrumental) returns at once `:337-339`, `:443-445`. Otherwise NetEase `:499-539`. The song is picked by title, artist and duration within 3.5 s `:252-267`. Synced lyrics need at least 3 timestamp lines `:531-533`.
- Ranking: `better` keeps the higher kind `:320-335`.
- Timeout 5 s per request `:132-142`.
- Frontend: `fetchLyrics` `apps/desktop/src/lib/platform/lyrics.ts:8-26`; the store `apps/desktop/src/lib/modules/lyrics.svelte.ts:25-51`.

## Connected to

- **owns:** none
- **owned-by:** none
- **joins:** [lyrics-view](lyrics-view.md) (consumes the payload and gates requests); [music-page](music-page.md) (calls `lyrics.load`).
- **looks-like-but-is-not:** [spotify-web-api](spotify-web-api.md). Spotify has no lyrics endpoint here; this card does not use Spotify.

## If you change this

- **Hits:** the `Kind` enum, serde lowercase (`apps/desktop/src-tauri/src/lyrics.rs:19-26`) against `apps/desktop/src/lib/platform/lyrics.ts:6` and `apps/desktop/src/lib/modules/lyrics.svelte.ts:8`; the cache file shape `CacheEntry` `:46-51` (old files parse or are ignored); [lyrics-view](lyrics-view.md). `apps/desktop/tests/unit/lib/modules/lyrics.test.ts` covers only the TS parser and gate; `apps/desktop/src-tauri/tests/lyrics.rs` covers `clean_track_query`, `pick_netease`, `strip_credits` and the cache TTL and eviction, not the waterfall order.
- **Does not hit:** the SMTC session, the waveform, the Spotify client.

## See

- Source: `apps/desktop/src-tauri/src/lyrics.rs`
- Rules: `apps/desktop/src-tauri/AGENTS.md`
