---
type: object
cluster: music
universe: live
status: verified
description: Windows audio outputs and master volume: device list, default switch, mute, OutputPicker
cites: [apps/desktop/src-tauri/src/audio.rs, apps/desktop/src-tauri/src/lib.rs, apps/desktop/src-tauri/src/waveform.rs, apps/desktop/src/lib/platform/sound.ts, apps/desktop/src/lib/modules/sound.svelte.ts, apps/desktop/src/lib/ui/OutputPicker.svelte, apps/desktop/src/lib/ui/MusicDock.svelte, apps/desktop/src/lib/ui/SoundBar.svelte, apps/desktop/src/lib/ui/MusicBar.svelte]
stamp: dd50032fb2d8
---

# Audio outputs

The render endpoints Windows offers, the default one, its master volume and mute, and the one output menu. Product word: "sound" or "output"; code: `SoundState`, `AudioHandle`, `set_output`.

## Why this shape

Windows keeps its own volume and device list, so Wisp reads and drives them through the OS. A single COM thread owns every COM call and talks to the rest of the app through a channel, and it re-emits on device or volume change. The master volume is also kept in an atomic so the visualizer can read it without a lock.

## Shape

- Types: `AudioDevice` `apps/desktop/src-tauri/src/audio.rs:23-30`; `SoundState` `:32-39`; `kind` maps form factor to headphones, monitor or speaker `:41-47`.
- Master volume atomic: `MASTER_VOLUME` `:4-9`, written by `record_audio_state` `:15-21`.
- COM thread `init` `:240-309`: enumerates active render endpoints `:177-220`; registers device and volume callbacks `:251-267`; emits `sound` at `:268` and after each refresh `:303`.
- Commands travel as `Cmd` `:90-96`. Default switch uses the undocumented `IPolicyConfig::set_default_endpoint` for three roles `:225-238`; interface declared `:74-87`.
- Volume and mute: `SetMasterVolumeLevelScalar` and `SetMute` `:284-293`.
- Commands `sound_state` `:371-377`, `set_output` `:379-385`, `set_volume` `:387-393`, `set_mute` `:395-401`. Non-Windows no-ops `:336-363`.
- Started from `apps/desktop/src-tauri/src/lib.rs:239`.
- Frontend: `apps/desktop/src/lib/platform/sound.ts:7-60`; store `apps/desktop/src/lib/modules/sound.svelte.ts:11-76` (default volume 0.68 `:13`, wheel step 0.02 `:70`, `pickOutput` sets `switchFailed` on error `:55-62`). Menu `apps/desktop/src/lib/ui/OutputPicker.svelte:13-22` is the only output menu; it goes read-only with a note on failure `:18-19`.
- Consumers: `apps/desktop/src/lib/ui/MusicDock.svelte:32`, `apps/desktop/src/lib/ui/SoundBar.svelte:33` and `:67`, each opened by `apps/desktop/src/lib/ui/OutputTrigger.svelte`, and the volume controls via the `sound` store.

## Connected to

- **owns:** none
- **owned-by:** none
- **joins:** [visualizer-frames](visualizer-frames.md) (reads master volume to scale endpoint captures, `apps/desktop/src-tauri/src/waveform.rs:800`); [music-bar](music-bar.md) (through the output menu).
- **looks-like-but-is-not:** [smtc-session](smtc-session.md). SMTC controls the playing app; this card controls the Windows device and its volume.

## If you change this

- **Hits:** `SoundState` (`apps/desktop/src-tauri/src/audio.rs:32-39`) against `SoundPayload` (`apps/desktop/src/lib/platform/sound.ts:14-19`); the `sound` event name in both files; `AudioDevice.kind` values (`apps/desktop/src-tauri/src/audio.rs:41-47` against `apps/desktop/src/lib/platform/sound.ts:11`); `MASTER_VOLUME` readers in `waveform.rs`.
- **Does not hit:** the media commands; the waveform envelope.

## See

- Source: `apps/desktop/src-tauri/src/audio.rs`
- Rules: `apps/desktop/src-tauri/AGENTS.md`
