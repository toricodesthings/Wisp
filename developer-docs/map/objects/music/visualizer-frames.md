---
type: object
cluster: music
universe: live
status: verified
description: Live spectrum frames: WASAPI loopback worker, FFT bands, and the watch_audio_levels Channel
cites: [apps/desktop/src-tauri/src/waveform.rs, apps/desktop/src-tauri/src/audio.rs, apps/desktop/src-tauri/src/media.rs, apps/desktop/src-tauri/tests/waveform.rs, apps/desktop/src/lib/platform/waveform.ts, apps/desktop/src/lib/modules/waveform.svelte.ts, apps/desktop/src/lib/modules/silkWave.ts, apps/desktop/src/lib/ui/SilkWave.svelte, apps/desktop/src/lib/island/Live.svelte]
stamp: 591a2fc85234
---

# Visualizer frames

The live audio analysis: a worker thread captures the playing app's audio, runs an FFT, and streams 5 band and 16 bar frames over a Tauri Channel to any subscribed view. Product word: "visualizer"; code: `VisualizerFrame`, `watch_audio_levels`.

## Why this shape

The worker runs only while something is playing and someone is listening. Without subscribers it slows to 100 ms, and it stops capturing once a track is fully recorded. Per-app loopback is tried first so the bars follow the player, not every sound on the machine.

## Shape

- Frame: `VisualizerFrame` `apps/desktop/src-tauri/src/waveform.rs:17-23` (`bands5` [u8;5], `bars16` [u8;16], `rms`).
- Worker `spawn_worker` and its `Worker`/`Capture` types (Windows; no-op elsewhere). Sleeps until playing `:827-830`.
- Capture: process loopback for the source app `open_capture` `:621-643`; falls back to the default render endpoint `:645-654`. Switches to endpoint after 2 s of silence while the endpoint is audible `:785-793`.
- Stream stops (worker waits on a condvar) when the track is sealed and nobody subscribes `:815-832`.
- Cadence: 20 ms with subscribers, 100 ms without `:901-901`. Endpoint captures are divided by master volume `:774-774` (see [audio-outputs](audio-outputs.md)).
- DSP: `compute_spectrum_frame` `:194-259` (Hann 1024 FFT via `microfft`, 5 bands `:215-221`, 16 bars with transient punch `:242-256`); `decay_frame` on silence `:261-279`.
- Fan-out: `watch_audio_levels` `:983-991` stores a `Channel` in `subscribers` `:438`; `unwatch_audio_levels` `:993-999`.
- Frontend: `watchAudioLevels` `apps/desktop/src/lib/platform/waveform.ts:28-53` (handles unsubscribe during subscribe `:36-51`). Store `apps/desktop/src/lib/modules/waveform.svelte.ts:16-25` subscribes on the first listener and unsubscribes on the last `:44-51`. Consumers: `apps/desktop/src/lib/ui/SilkWave.svelte:76-78` and `apps/desktop/src/lib/island/Live.svelte:2`.

## Connected to

- **owns:** none
- **owned-by:** none
- **joins:** [smtc-session](smtc-session.md) (the hint that starts and stops capture); [waveform-envelope](waveform-envelope.md) (same worker writes buckets); [silk-wave](silk-wave.md) (`liveEnvelope` turns bars16 into a curve).
- **looks-like-but-is-not:** [waveform-envelope](waveform-envelope.md). Frames are transient; the envelope is the stored record.

## If you change this

- **Hits:** `VisualizerFrame` on both sides (`apps/desktop/src-tauri/src/waveform.rs:17-23`, `apps/desktop/src/lib/platform/waveform.ts:6-10`); `liveEnvelope` in `apps/desktop/src/lib/modules/silkWave.ts:132-152`; `ui/SilkWave.svelte` and `island/Live.svelte`; spectrum tests `apps/desktop/src-tauri/tests/waveform.rs:18-62`, `:125-147`, `:172-200`.
- **Does not hit:** `waveform.rs` cache and envelope code; `media.rs`.

## See

- Source: `apps/desktop/src-tauri/src/waveform.rs`
- Rules: `apps/desktop/src-tauri/AGENTS.md`
