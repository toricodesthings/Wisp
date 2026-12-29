---
type: object
cluster: machine
universe: live
status: verified
description: The \\.\pipe\wisp-sensors protocol: one ASK byte in, one JSON Reply out, with its pipe DACL
cites: [apps/desktop/src-tauri/src/sensors.rs, apps/desktop/src-tauri/src/sensor_app/client.rs, apps/desktop/src-tauri/src/sensors/service.rs, apps/desktop/src-tauri/src/system.rs, apps/desktop/src-tauri/tests/sensors.rs]
stamp: c376c429d983
---

# Sensor pipe

The only channel between Wisp and the sensor service: a message-mode named pipe. The client sends one byte `T` and reads one JSON `Reply`. The shared types are `apps/desktop/src-tauri/src/sensors.rs:31-32` and `:24-37`.

## Why this shape

The request carries no parameters, so the service has nothing to validate beyond the one byte. Replies are small and bounded, and the client never blocks the sampler for long.

## Shape

- Constants: `PIPE` = `\\.\pipe\wisp-sensors` (`apps/desktop/src-tauri/src/sensors.rs:15`), `ASK` = `b'T'` (`apps/desktop/src-tauri/src/sensors.rs:16`). The client also hard-codes the name (`apps/desktop/src-tauri/src/sensor_app/client.rs:23`) instead of using `PIPE`.
- Client `query()` (`apps/desktop/src-tauri/src/sensor_app/client.rs:19-52`): `CallNamedPipeW` with a 256-byte reply buffer (`:20`) and a 100 ms timeout (`:29`). Returns `None` when the pipe is absent or the JSON does not parse (`:32-51`). Logs only on state change (`:32-36`, `:40-48`).
- `Reply { cpu, reason, build }` (`apps/desktop/src-tauri/src/sensors.rs:30-37`), `CpuTemp { temp, tmax }` (`:24-28`).
- Service `serve` (`apps/desktop/src-tauri/src/sensors/service.rs:503-552`):
  - DACL `D:(A;;GRGW;;;IU)(A;;GA;;;SY)`: interactive users read and write, SYSTEM full (`:505`).
  - One instance, message mode, `PIPE_REJECT_REMOTE_CLIENTS` (`:516-527`), 512-byte buffers (`:522-523`).
  - Reads one byte; only `req[0] == ASK` gets a reply (`:470-483`). Anything else is dropped and the pipe disconnected (`:548-549`).
  - IO waits are 200 ms (`:464`, `:479`, `:493`).
  - Reply is `serde_json` of `sensor.read()` (`:484`).
- Consumer: `apps/desktop/src-tauri/src/system.rs:230-234`. A reply with `cpu` sets the reading; `reason == "busy"` keeps the last reading; anything else clears it.
- `sensors_status` reads `build` from the reply (`apps/desktop/src-tauri/src/system.rs:319`).

## Connected to

- **owns:** none
- **owned-by:** [sensor-service](sensor-service.md) (server), [system-sampler](system-sampler.md) and `sensors_status` in `system.rs` (clients)
- **joins:** [sensor-build-fingerprint](sensor-build-fingerprint.md) (the `build` field)
- **looks-like-but-is-not:** the `sensors_*` Tauri commands, which are the UI's install and status calls and never touch the pipe except `sensors_status`

## If you change this

- **Hits:** `sensors.rs` (`PIPE`, `ASK`, `Reply`, `CpuTemp`); `sensor_app/client.rs` (`query`, its hard-coded name); `sensors/service.rs` (`serve`, DACL, reply); `system.rs` sampler branch and `sensors_status`; `tests/sensors.rs` (`replies_parse_and_exit_codes_map`); [sensor-build-fingerprint](sensor-build-fingerprint.md) (the service sources hashed).
- **Does not hit:** `modules/system.svelte.ts` (it never sees the pipe).

## See

- Source: `apps/desktop/src-tauri/src/sensor_app/client.rs`
- Rules: `apps/desktop/src-tauri/AGENTS.md`
