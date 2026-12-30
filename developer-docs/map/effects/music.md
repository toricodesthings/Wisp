# Music effects: what a change hits

| If you change | Open these cards | First-order hits |
| --- | --- | --- |
| `MediaState` fields or the `media` event | [smtc-session](../objects/music/smtc-session.md), [media-store](../objects/music/media-store.md), [playback-merge](../objects/music/playback-merge.md) | `media.rs`; `platform/media.ts`; `tests/unit/lib/modules/media.test.ts` |
| `track_hash` algorithm | [smtc-session](../objects/music/smtc-session.md), [media-store](../objects/music/media-store.md), [waveform-envelope](../objects/music/waveform-envelope.md) | `media.rs` and `modules/media.ts` must match; `tests/unit/lib/modules/media.test.ts`; saved waveform keys change, so old envelopes stop matching |
| `CACHE_VERSION` or envelope record layout | [waveform-envelope](../objects/music/waveform-envelope.md) | `waveform.rs`; old `waveforms.bin` is discarded; `src-tauri/tests/waveform.rs` |
| `BUCKETS` (78) | [waveform-envelope](../objects/music/waveform-envelope.md), [silk-wave](../objects/music/silk-wave.md) | `waveform.rs`; `WAVE_BUCKETS` in `modules/silkWave.ts`; `modules/waveform.svelte.ts` |
| `VisualizerFrame` shape | [visualizer-frames](../objects/music/visualizer-frames.md), [silk-wave](../objects/music/silk-wave.md) | `waveform.rs`; `platform/waveform.ts`; `ui/SilkWave.svelte`; `island/Live.svelte` |
| Spectrum band or bar tuning | [visualizer-frames](../objects/music/visualizer-frames.md) | `waveform.rs`; `src-tauri/tests/waveform.rs` |
| Envelope curve (percentiles, contrast, rest level) | [silk-wave](../objects/music/silk-wave.md) | `modules/silkWave.ts`; `tests/unit/lib/modules/silkWave.test.ts`; not the Rust cache |
| `SpotifyCmd` variants | [spotify-web-api](../objects/music/spotify-web-api.md), [music-page](../objects/music/music-page.md), [music-bar](../objects/music/music-bar.md) | `spotify.rs`; `platform/spotify.ts`; `lib.rs`; `pages/Music.svelte` |
| Spotify command names (`spotify_*`) | [spotify-sign-in](../objects/music/spotify-sign-in.md), [spotify-web-api](../objects/music/spotify-web-api.md) | `lib.rs`; matching `invoke` in `platform/spotify.ts` |
| Spotify OAuth scopes or redirect port | [spotify-sign-in](../objects/music/spotify-sign-in.md) | `spotify.rs`; `modules/spotify.ts` copy; users must consent again; Spotify dashboard redirect |
| Where Spotify tokens are stored | [spotify-sign-in](../objects/music/spotify-sign-in.md) | `spotify.rs` (Credential Manager); `Stored` blob format; `spotify.rs` session |
| `SpotifyAuthStatus` or `SpotifyPlayerSnapshot` fields | [spotify-web-api](../objects/music/spotify-web-api.md), [playback-merge](../objects/music/playback-merge.md), [spotify-sign-in](../objects/music/spotify-sign-in.md) | `spotify.rs`; `platform/spotify.ts`; `tests/unit/lib/modules/spotify.test.ts` |
| `Playback` type | [playback-merge](../objects/music/playback-merge.md), [music-page](../objects/music/music-page.md), [music-bar](../objects/music/music-bar.md) | `modules/spotify.ts`; `pages/Music.svelte`; `ui/MusicBar.svelte`; `tests/unit/lib/modules/spotify.test.ts` |
| Lyrics `Kind` enum or payload | [lyrics-lookup](../objects/music/lyrics-lookup.md), [lyrics-view](../objects/music/lyrics-view.md) | `lyrics.rs`; `platform/lyrics.ts`; `modules/lyrics.svelte.ts` |
| Lyrics provider order or matching | [lyrics-lookup](../objects/music/lyrics-lookup.md) | `lyrics.rs`; the waterfall order has no Rust test (`tests/lyrics.rs` covers `pick_netease` matching) |
| LRC parser or active-line search | [lyrics-view](../objects/music/lyrics-view.md) | `modules/lyrics.ts`; `tests/unit/lib/modules/lyrics.test.ts` |
| Lyrics cache file or TTLs | [lyrics-lookup](../objects/music/lyrics-lookup.md) | `lyrics.rs` |
| `sound` event or `SoundState` | [audio-outputs](../objects/music/audio-outputs.md), [visualizer-frames](../objects/music/visualizer-frames.md) | `audio.rs`; `platform/sound.ts`; `modules/sound.svelte.ts` |
| `MASTER_VOLUME` or its readers | [audio-outputs](../objects/music/audio-outputs.md), [visualizer-frames](../objects/music/visualizer-frames.md) | `audio.rs`; `waveform.rs` |
| `OutputPicker` or the output menu | [audio-outputs](../objects/music/audio-outputs.md), [music-page](../objects/music/music-page.md), [music-bar](../objects/music/music-bar.md) | `ui/OutputPicker.svelte`; `ui/MusicDock.svelte`; `ui/SoundBar.svelte:32,66`; `ui/OutputTrigger.svelte`; `ui/MusicBar.svelte` |
| `SilkWave` props | [silk-wave](../objects/music/silk-wave.md), [music-bar](../objects/music/music-bar.md), [music-page](../objects/music/music-page.md) | `ui/MusicBar.svelte`; `pages/Music.svelte:512,626` |
| Music page polling intervals (8 s, 20 s, 600 ms, 350 ms) | [music-page](../objects/music/music-page.md), [spotify-web-api](../objects/music/spotify-web-api.md) | `pages/Music.svelte`; `modules/spotify.svelte.ts` (60 s sync gap) |
| `lib.rs` `.manage(...)` or `audio::init` / `waveform::init` ordering | [smtc-session](../objects/music/smtc-session.md), [audio-outputs](../objects/music/audio-outputs.md), [waveform-envelope](../objects/music/waveform-envelope.md) | `lib.rs` |
