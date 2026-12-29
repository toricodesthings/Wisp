---
type: process
status: verified
description: A track change from the OS session through Rust, the media store and the Music or Home views
consumes: [../objects/music/smtc-session.md, ../objects/music/media-store.md, ../objects/music/playback-merge.md, ../objects/music/waveform-envelope.md]
produces: [../objects/music/music-bar.md, ../objects/music/music-page.md, ../objects/music/visualizer-frames.md]
cites: [apps/desktop/src-tauri/src/media.rs, apps/desktop/src-tauri/src/waveform.rs, apps/desktop/src-tauri/src/audio.rs, apps/desktop/src/lib/platform/media.ts, apps/desktop/src/lib/modules/media.svelte.ts, apps/desktop/src/lib/modules/waveform.svelte.ts, apps/desktop/src/lib/pages/Music.svelte, apps/desktop/src/lib/ui/MusicBar.svelte, apps/desktop/tests/unit/lib/modules/media.test.ts, apps/desktop/tests/unit/lib/modules/spotify.test.ts]
stamp: 027e3da0b2ba
---

# Music track change

A change in the OS playback session reaches every music view as one `Playback`, and starts the waveform, lyrics and Spotify follow-ups.

## Input → Movement → Output

The OS raises a session event, which `emit_current` turns into a `media` payload. The media store applies it and the page derives the merged playback. Views then start their follow-ups (waveform, Spotify sync, lyrics). Output is the updated bar and page, with the envelope and lyrics filling in behind.

## Why this shape

The Rust side emits on every event and never debounces, so the UI always sees the latest session. Follow-ups wait behind short timers (600 ms Spotify sync, 350 ms lyrics) so a quick skip does not fire a request per track.

## Steps

1. WinRT fires a property, playback or timeline change; `emit_current` reads the session and emits `"media"` `apps/desktop/src-tauri/src/media.rs:150-256` (emit at `:255`). Session swaps re-wire at `apps/desktop/src-tauri/src/media.rs:258-302`.
2. Rust forwards a `MediaHint` to the waveform worker `apps/desktop/src-tauri/src/media.rs:227-235` → `apps/desktop/src-tauri/src/waveform.rs:494-506`; a track change persists the envelope `apps/desktop/src-tauri/src/waveform.rs:501-503`.
3. The media store's `onMedia(applyMedia)` listener (`apps/desktop/src/lib/modules/media.svelte.ts:90`, wrapper `apps/desktop/src/lib/platform/media.ts:24-28`) calls `applyMedia` `apps/desktop/src/lib/modules/media.svelte.ts:82-88`. A new `coverId` triggers `refreshCover` `apps/desktop/src/lib/modules/media.svelte.ts:53-69` and `media_cover`.
4. The page derives `mergePlaybackSource` `apps/desktop/src/lib/pages/Music.svelte:72` and `apps/desktop/src/lib/ui/MusicBar.svelte:25`.
5. `syncSpotify` fires 600 ms after a hash change `apps/desktop/src/lib/pages/Music.svelte:190-212`.
6. `syncLyrics` fires after 350 ms `apps/desktop/src/lib/pages/Music.svelte:214-226`.
7. `syncTrackWaveform` starts following the envelope `apps/desktop/src/lib/pages/Music.svelte:172-176` (`waveform.follow` in `apps/desktop/src/lib/modules/waveform.svelte.ts:52-66`).

## If you change this

- **Hits:** the `media` payload both sides (`apps/desktop/src-tauri/src/media.rs:5-20`, `apps/desktop/src/lib/platform/media.ts:7-20`); the timers in `Music.svelte` and `MusicBar.svelte`; `apps/desktop/tests/unit/lib/modules/media.test.ts`, `apps/desktop/tests/unit/lib/modules/spotify.test.ts`.
- **Does not hit:** the audio device path (`audio.rs`); the lyrics cache.

## See

- Objects: [smtc-session](../objects/music/smtc-session.md), [media-store](../objects/music/media-store.md), [playback-merge](../objects/music/playback-merge.md), [waveform-envelope](../objects/music/waveform-envelope.md), [music-page](../objects/music/music-page.md), [music-bar](../objects/music/music-bar.md)
- Source: `apps/desktop/src-tauri/src/media.rs`
