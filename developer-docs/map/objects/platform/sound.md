---
type: object
cluster: platform
universe: live # live | leftover | ghost
status: verified
description: sound store: audio output devices, volume and mute, driven by the Rust audio commands and a sound event
cites: [apps/desktop/src/lib/modules/sound.svelte.ts, apps/desktop/src/lib/platform/sound.ts, apps/desktop/src-tauri/src/lib.rs, apps/desktop/src-tauri/src/audio.rs]
stamp: 614832b471dc
---

# Sound

`sound.svelte.ts` is the reactive store for the audio output: the device list, the active device, volume and mute. The IPC wrappers in `platform/sound.ts` call the Rust `sound_state`, `set_output`, `set_volume` and `set_mute` commands and listen for the `sound` event.

## Why this shape

The store is the only place the UI holds sound state. Rust pushes the full `SoundPayload` on the `sound` event and `apply` copies it in. Volume and mute change the store first and then call Rust; device changes wait for Rust's ok.

## Shape

- `apply` (`apps/desktop/src/lib/modules/sound.svelte.ts:17-23`) copies a `SoundPayload` into the `$state` fields and clears `switchFailed`.
- Initial state is read once with `getSoundState` (`:25-27`), and later updates come from `onSound` (`:28`).
- `pickOutput` (`:55-62`) calls `setOutput`. On failure it sets `switchFailed` and keeps the current device.
- `setVolume` (`:63-67`) clamps to 0..1 and updates locally before calling `setVolume`. `wheel` (`:68-71`) steps volume by 0.02.
- `toggleMute` (`:72-75`) flips `muted` locally and calls `setMute`.
- `platform/sound.ts` wraps the commands: `getSoundState` (`:27-35`), `setOutput` (`:37-46`), `setVolume` (`:48-53`), `setMute` (`:55-60`), `onSound` (`:21-25`). Each returns nothing outside Tauri (`isTauri()` guards).
- The Rust commands are registered at `apps/desktop/src-tauri/src/lib.rs:165-168` (`audio::sound_state`, `set_output`, `set_volume`, `set_mute`).

## Connected to

- **owns:** none
- **owned-by:** none
- **joins:** `audio.rs` through the `sound_state` / `set_output` / `set_volume` / `set_mute` commands and the `sound` event.
- **looks-like-but-is-not:** `platform/sound.ts`. It only invokes commands and listens for the event; the state lives in the store.

## If you change this

- **Hits:** `sound.svelte.ts` (store fields and `apply`); `platform/sound.ts` (payload type must match the serde shape of the Rust `SoundState` in `audio.rs:34`); `lib.rs` command list if a command is renamed.
- **Does not hit:** the `isTauri()` guards in `platform/sound.ts`; they stay as runtime checks.

## See

- Source: `apps/desktop/src/lib/modules/sound.svelte.ts`, `apps/desktop/src/lib/platform/sound.ts`
- Rules: `apps/desktop/AGENTS.md` (UI pieces: `OutputPicker` is the only audio output menu)
