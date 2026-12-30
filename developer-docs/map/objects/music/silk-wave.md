---
type: object
cluster: music
universe: live
status: verified
description: Silk wave renderer: pure envelope and geometry in silkWave.ts, drawn by SilkWave.svelte
cites: [apps/desktop/src/lib/modules/silkWave.ts, apps/desktop/src/lib/ui/SilkWave.svelte, apps/desktop/tests/unit/lib/modules/silkWave.test.ts, apps/desktop/src-tauri/src/waveform.rs, apps/desktop/src/lib/ui/MusicBar.svelte, apps/desktop/src/lib/pages/Music.svelte]
stamp: ea89251f2f9a
---

# Silk wave

The seek-bar waveform: a smooth envelope with bars under it, drawn as SVG paths. Recorded tracks use the envelope; live audio uses the bar levels. Product word: "silk wave"; code: `silkWaveGeometry`, `resolveEnvelope`, `liveEnvelope`.

## Why this shape

The geometry is pure, so the tests check bounds and bar counts without a DOM. The component only animates toward the goal curve and keeps the playhead out of the geometry, so moving the playhead does not rebuild the path. Motion is skipped when reduced motion or the calm setting is on.

## Shape

- Presets: `PRESETS` `apps/desktop/src/lib/modules/silkWave.ts:23-27` (full 632x72 at 78 samples; mini 248x28 at 34; ribbon 224x34 at 40 with 43 bars).
- `resolveEnvelope` `:63-130`: maps the 8th to 95th percentile of heard buckets to 0..1 (`:82-88`), contrast 1.4 `:74`, rest level 0.16 `:72`, unheard buckets ahead of the playhead taper to rest `:112-121`.
- `liveEnvelope` `:132-152`: centre-out curve from `bars16` when no duration is known.
- `silkWaveFromEnvelope` `:169-207`: top, bottom and area paths plus bars. `barPathBuckets` `:217-234` folds bars into three opacity tiers.
- `silkWaveGeometry` `:236-245`: the entry point.
- Component `ui/SilkWave.svelte`: props `:14-26`; sample count by variant `:56`; live versus recorded `:53-60`; live bars from `waveform.subscribe` `:76-78`; glide with rAF `tickSmooth` `:81-97`; calm snaps `:104-114`; drag and hover `:46-48`.
- Mounted by `apps/desktop/src/lib/ui/MusicBar.svelte:150`, `apps/desktop/src/lib/pages/Music.svelte:341` and `:341`.

## Connected to

- **owns:** none
- **owned-by:** none
- **joins:** [waveform-envelope](waveform-envelope.md) (recorded peaks and observed flags); [visualizer-frames](visualizer-frames.md) (live bars).
- **looks-like-but-is-not:** the Rust envelope pipeline. The Rust side stores raw dBFS; the curve shape is decided here, so tuning here does not change the cache.

## If you change this

- **Hits:** `apps/desktop/tests/unit/lib/modules/silkWave.test.ts:15-159` (bounds, bar counts 42 and 43, tiers, playhead); the `WAVE_BUCKETS` = 78 constant (`apps/desktop/src/lib/modules/silkWave.ts:1`) against `apps/desktop/src-tauri/src/waveform.rs:9`; props of `SilkWave.svelte` at its three call sites (`apps/desktop/src/lib/ui/MusicBar.svelte:150`, `apps/desktop/src/lib/pages/Music.svelte:341`, `apps/desktop/src/lib/pages/Music.svelte:341`).
- **Does not hit:** `waveform.rs`; the playback clock.

## See

- Source: `apps/desktop/src/lib/modules/silkWave.ts`
- Rules: `apps/desktop/AGENTS.md`
