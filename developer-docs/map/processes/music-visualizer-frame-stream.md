---
type: process
status: verified
description: Live spectrum frames from the WASAPI worker over a Channel to SilkWave and the island's Live view
consumes: [../objects/music/visualizer-frames.md, ../objects/music/waveform-envelope.md, ../objects/music/audio-outputs.md]
produces: [../objects/music/silk-wave.md]
cites: [apps/desktop/src-tauri/src/waveform.rs, apps/desktop/src/lib/platform/waveform.ts, apps/desktop/src/lib/modules/waveform.svelte.ts, apps/desktop/src/lib/modules/silkWave.ts, apps/desktop/src/lib/ui/SilkWave.svelte, apps/desktop/src/lib/island/Live.svelte, apps/desktop/src-tauri/tests/waveform.rs]
stamp: d64ff4e32536
---

# Visualizer frame stream

While a track plays and someone subscribes, a worker thread pushes spectrum frames to the views that draw bars.

## Input → Movement → Output

A playing track wakes the worker. It captures audio, computes bands and bars, and sends each frame over a Channel to every subscriber. Views draw the bars directly without re-rendering through Svelte state.

## Why this shape

The worker sleeps when nothing plays and stops capture after a track is sealed. Frames go out every 20 ms while someone listens and every 100 ms otherwise; the envelope keeps recording either way. Subscription is reference-counted on the frontend, so the channel closes when the last view leaves.

## Steps

1. Worker waits for `playing` `apps/desktop/src-tauri/src/waveform.rs:827-830`.
2. Process loopback, else endpoint capture `:619-641`; switches to endpoint after silence `:781-794`.
3. Each capture tick: FFT and bands `:796-808`, `compute_spectrum_frame` `:194-258`; endpoint gain from master volume `:771-771`.
4. Frame fanned out to subscribers `:834-838`; cadence 20 ms or 100 ms `:905-905`.
5. Frontend: `watchAudioLevels` opens the Channel `apps/desktop/src/lib/platform/waveform.ts:28-53`; the store subscribes on the first listener `apps/desktop/src/lib/modules/waveform.svelte.ts:16-25`.
6. `SilkWave` takes `bars16` via `waveform.subscribe` `apps/desktop/src/lib/ui/SilkWave.svelte:76-78`; `Live.svelte` imports the store `apps/desktop/src/lib/island/Live.svelte:2`.

## If you change this

- **Hits:** `VisualizerFrame` on both sides (`apps/desktop/src-tauri/src/waveform.rs:17-23`, `apps/desktop/src/lib/platform/waveform.ts:6-10`); the bar count 16 in `liveEnvelope` (`apps/desktop/src/lib/modules/silkWave.ts:132`); the spectrum tests `apps/desktop/src-tauri/tests/waveform.rs`.
- **Does not hit:** the envelope cache; SMTC; lyrics.

## See

- Objects: [visualizer-frames](../objects/music/visualizer-frames.md), [silk-wave](../objects/music/silk-wave.md), [audio-outputs](../objects/music/audio-outputs.md)
- Source: `apps/desktop/src-tauri/src/waveform.rs`
