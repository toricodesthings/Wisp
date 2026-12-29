---
type: object
cluster: machine
universe: live
status: verified
description: The 1 s Rust sampler thread that builds every System frame (CPU, GPU, RAM, drives, network)
cites: [apps/desktop/src-tauri/src/system.rs, apps/desktop/src-tauri/src/system/win.rs, apps/desktop/src-tauri/src/network.rs, apps/desktop/src-tauri/src/sensor_app/client.rs, apps/desktop/src-tauri/src/lib.rs, apps/desktop/src/lib/platform/system.ts, apps/desktop/src/lib/modules/system.ts, apps/desktop/src-tauri/tests/system.rs]
stamp: 64fab137d0fb
---

# System sampler

The one thread that reads Windows counters every second and sends a `SystemFrame` to each subscribed System page. The product word is "System"; the Rust names are `sampler` (`apps/desktop/src-tauri/src/system.rs:201`) and `win::Collector` (`apps/desktop/src-tauri/src/system/win.rs:310`).

## Why this shape

One thread serves all subscribers. The first `watch_system` starts it and the last `unwatch_system` lets it exit, so with the System page closed nothing samples.

## Shape

- `sampler(shared)` sleeps 1 s per loop (`apps/desktop/src-tauri/src/system.rs:212`), exits when no subscriber is left (`apps/desktop/src-tauri/src/system.rs:214-219`), and sends a clone of the frame to every channel (`apps/desktop/src-tauri/src/system.rs:260-267`).
- `watch_system` inserts the channel and starts the thread only on the first subscriber (`apps/desktop/src-tauri/src/system.rs:271-285`). `running` is the flag (`apps/desktop/src-tauri/src/system.rs:280`).
- Windows: `win::Collector::new` opens the PDH CPU query, picks the largest non-software DXGI adapter, loads `nvml.dll` only for NVIDIA (`apps/desktop/src-tauri/src/system/win.rs:334-344`, `apps/desktop/src-tauri/src/system/win.rs:336`, `apps/desktop/src-tauri/src/system/win.rs:112-114`).
- Drives are re-read every 30 ticks (`apps/desktop/src-tauri/src/system.rs:13`, `apps/desktop/src-tauri/src/system.rs:223-225`), fixed drives only (`apps/desktop/src-tauri/src/system/win.rs:482`), kind from seek penalty (`apps/desktop/src-tauri/src/system/win.rs:272-308`).
- CPU temperature is queried every 2 ticks while the setting is on (`apps/desktop/src-tauri/src/system.rs:15`, `apps/desktop/src-tauri/src/system.rs:226-234`). When it is off the reading is cleared (`apps/desktop/src-tauri/src/system.rs:226-227`). The query itself is in `machine/sensor-pipe`.
- RAM: `GlobalMemoryStatusEx` and SMBIOS type 17 for speed and slots (`apps/desktop/src-tauri/src/system/win.rs:456-469`, `apps/desktop/src-tauri/src/system.rs:82-132`).
- Non-Windows builds send an empty frame with only network data (`apps/desktop/src-tauri/src/system.rs:248-255`).
- `watch_network_detail` and `cpu_temperature` set atomics the sampler reads (`apps/desktop/src-tauri/src/system.rs:288-290`, `apps/desktop/src-tauri/src/system.rs:293-295`).

## Connected to

- **owns:** [system-frame](system-frame.md) (the payload), [network-rates](network-rates.md) (the `net` part, sampled each tick at `apps/desktop/src-tauri/src/system.rs:245`), [power-mode](power-mode.md) (separate commands, same file)
- **owned-by:** none
- **joins:** [system-page](system-page.md) via `watch_system` / `unwatch_system` (`apps/desktop/src/lib/platform/system.ts:18-36`); `machine/sensor-pipe` via `client::query` (`apps/desktop/src-tauri/src/system.rs:229`)
- **looks-like-but-is-not:** `speed-test` (also a thread and channel, but it only runs while the user taps Start)

## If you change this

- **Hits:** `system.rs` (frame, tick cadence, subscriber lifecycle), `system/win.rs`, `tests/system.rs` (SMBIOS, LUID, engine and drive tests), `apps/desktop/src/lib/platform/system.ts` (`watchSystem`), `modules/system.ts` types when a field changes, `system-frame`.
- **Does not hit:** `modules/systemFixtures.ts` (browser-preview scenes never touch the sampler; update it only if the frame type changes).

## See

- Source: `apps/desktop/src-tauri/src/system.rs`
- Rules: `apps/desktop/src-tauri/AGENTS.md`
