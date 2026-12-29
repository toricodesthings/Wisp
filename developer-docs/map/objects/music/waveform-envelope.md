---
type: object
cluster: music
universe: live
status: verified
description: Per-track loudness envelope (78 buckets) recorded while playing, persisted to waveforms.bin
cites: [apps/desktop/src-tauri/src/waveform.rs, apps/desktop/src-tauri/tests/waveform.rs, apps/desktop/src/lib/platform/waveform.ts, apps/desktop/src/lib/modules/waveform.svelte.ts, apps/desktop/src/lib/modules/silkWave.ts]
stamp: 8912122e92b7
---

# Waveform envelope

The per-track memory of how loud each part of a song is: 78 buckets, filled as the track plays and saved to disk. Product word: "waveform"; code: `EnvelopeRecord`, `WaveformSnapshot`, `track_waveform`.

## Why this shape

Live audio shows only the current moment. The envelope lets the seek bar show the whole track's shape, including parts not yet heard. A bucket is written only when heard, and a volume change mid-listen is corrected against what was already recorded, so the shape stays comparable across listens.

## Shape

- Constants: `BUCKETS` 78 `apps/desktop/src-tauri/src/waveform.rs:9`; `CACHE_LIMIT` 2000 `:10`; `CACHE_VERSION` 3 `:14`; `RECORD_BYTES` 96 `:15`.
- Record: hash, observed bitmask (u128), 78 peak bytes; `is_sealed` when all 78 observed `:43-74`.
- Writing: `record_bucket` `:301-332`. Tracks under 5 s and silence are skipped `:302` (`SILENCE_RMS` `:280`). Levels are K-weighted dBFS mapped to 1..=255 by `level_q` `:290-293`, floor -80 dB `:281`. Unseen buckets are written, seen ones blended `:324-331`. The `Listen` struct tracks volume offset `:283-288`. Shortcut note `:300-300`.
- Persistence: `encode_cache` keeps the newest 2000 `:334-349`; `decode_cache` drops other versions `:351-370`; file `waveforms.bin` in the app cache dir `:951`. Saved on track change or stop `:494-506`, `:470-484`.
- In-memory store `Shared` `:433-485`; LRU reorder on insert `:443-455`, windows only.
- Timeline backfill for Spotify with no SMTC duration: `apply_media_hint` `:383-400`, `apply_timeline_backfill` `:402-431` (needs duration of at least 5 s).
- Command `track_waveform` `:979-985` returns `WaveformSnapshot` `:25-31`.
- Frontend: `trackWaveform` `apps/desktop/src/lib/platform/waveform.ts:18-26`; `loadTrack` `apps/desktop/src/lib/modules/waveform.svelte.ts:67-83` (keeps a sealed track polling only until all 78 buckets are seen `:61-61`).

## Connected to

- **owns:** none
- **owned-by:** none
- **joins:** [smtc-session](smtc-session.md) (the hint from `notify_media`); [visualizer-frames](visualizer-frames.md) (the same worker writes buckets); [silk-wave](silk-wave.md) (draws the snapshot).
- **looks-like-but-is-not:** [visualizer-frames](visualizer-frames.md). Frames are live and never stored; the envelope is stored and only grows.

## If you change this

- **Hits:** `CACHE_VERSION` (`apps/desktop/src-tauri/src/waveform.rs:14`; a bump silently discards old `waveforms.bin`, `:352`); `BUCKETS` 78 against `WAVE_BUCKETS` in `apps/desktop/src/lib/modules/silkWave.ts:1` and `snap.peaks.length` checks in `apps/desktop/src/lib/modules/waveform.svelte.ts:77`; the `WaveformSnapshot` JSON against `apps/desktop/src/lib/platform/waveform.ts:12-16`; tests `apps/desktop/src-tauri/tests/waveform.rs:107-123`, `:149-170`, `:202-213`, `:263-282`, `:284-320`.
- **Does not hit:** the live spectrum path (`compute_spectrum_frame`); the silk wave curve in `silkWave.ts`.

## See

- Source: `apps/desktop/src-tauri/src/waveform.rs`
- Rules: `apps/desktop/src-tauri/AGENTS.md`
