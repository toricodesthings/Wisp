---
type: object
cluster: machine
universe: live
status: verified
description: BUILD hash of sensor service sources and PawnIO pins; a mismatch reinstalls once per session
cites: [apps/desktop/src-tauri/build.rs, apps/desktop/src-tauri/src/sensors.rs, apps/desktop/src-tauri/src/system.rs, apps/desktop/src-tauri/src/sensors/service.rs, apps/desktop/src/lib/modules/system.svelte.ts, apps/desktop/src/lib/pages/System.svelte, apps/desktop/scripts/fetch-pawnio.mjs, apps/desktop/src-tauri/src/sensor_app/client.rs, apps/desktop/src-tauri/src/bin/wisp-sensors.rs, apps/desktop/src-tauri/tests/sensors.rs]
stamp: 40483e6cf379
---

# Sensor build fingerprint

`sensors::BUILD` is a hash computed at compile time over the files that make up the sensor service and the PawnIO pins. The running service reports it in every reply, and Wisp compares it to its own to decide whether the installed service is out of date.

## Why this shape

Wisp can be updated without the service being touched, so the installed copy would otherwise go stale silently. The hash turns "a service source or pin changed" into an automatic reinstall on the first System page visit each session.

## Shape

- `build.rs` hashes four inputs in this order (`apps/desktop/src-tauri/build.rs:3-8`): `src/sensors.rs`, `src/sensors/service.rs`, `src/bin/wisp-sensors.rs`, `../scripts/fetch-pawnio.mjs`. CRLF is normalised before hashing (`apps/desktop/src-tauri/build.rs:15`). A missing file hashes as empty (`apps/desktop/src-tauri/build.rs:14`). The result is `WISP_SENSORS_BUILD` (`apps/desktop/src-tauri/build.rs:17`).
- `apps/desktop/src-tauri/src/sensors.rs:14` exposes it as `BUILD`.
- The service puts `BUILD` in every reply (`apps/desktop/src-tauri/src/sensors/service.rs:369`, `:402`).
- `sensors_status` sets `outdated` when the service is installed and the live reply's `build` differs (`apps/desktop/src-tauri/src/system.rs:307-326`, `:318`).
- Front end: `Sensors.refresh()` then `update()` (`apps/desktop/src/lib/pages/System.svelte:70`). `update()` runs once per session (`apps/desktop/src/lib/modules/system.svelte.ts:52-56`) and calls `allow(true)` (`:55`). In the update path a failure closes the sheet silently (`:67-69`).

## Connected to

- **owns:** none
- **owned-by:** none
- **joins:** [sensor-service](sensor-service.md) (hashed sources); [pawnio-bundle](pawnio-bundle.md) (pins hashed through `fetch-pawnio.mjs`); [sensor-elevation](sensor-elevation.md) (the reinstall runs through it); [sensor-pipe](sensor-pipe.md) (`build` is a reply field)
- **looks-like-but-is-not:** the app version. The version comes from root `package.json`; `BUILD` moves only when service inputs move.

## If you change this

- **Hits:** any listed input changes `BUILD` and so triggers a reinstall on users' machines the next time they open System. Edits to `build.rs` (list or hash), `sensors.rs`, `sensors/service.rs`, `bin/wisp-sensors.rs`, or the pins in `scripts/fetch-pawnio.mjs`. `apps/desktop/src-tauri/tests/sensors.rs:40` (uses `BUILD`). `system.rs` `sensors_status`. [pawnio-bundle](pawnio-bundle.md) when pins move.
- **Does not hit:** `sensor_app/client.rs`. It does not compile into the service binary (`sensor_app.rs` declares it, and the bin includes only `sensors.rs`), so a client-only edit changes no service behaviour and correctly leaves `BUILD` alone.

## See

- Source: `apps/desktop/src-tauri/build.rs`
- Rules: `apps/desktop/src-tauri/AGENTS.md`
