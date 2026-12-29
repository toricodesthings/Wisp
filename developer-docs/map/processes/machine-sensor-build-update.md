---
type: process
status: verified
description: A service built from older sensor sources is reinstalled once when the System page opens
consumes: [../objects/machine/sensor-build-fingerprint.md, ../objects/machine/sensor-pipe.md]
produces: [../objects/machine/sensor-service.md]
cites: [apps/desktop/src/lib/pages/System.svelte, apps/desktop/src/lib/modules/system.svelte.ts, apps/desktop/src-tauri/src/system.rs, apps/desktop/src-tauri/src/sensors.rs, apps/desktop/src-tauri/build.rs]
stamp: 3fdf825c1997
---

# Sensor build update

When Wisp is newer than the installed sensor service, opening the System page reinstalls the service through the same elevated path, once per session.

## Input → Movement → Output

An installed service reports its `build` hash in each reply. On page mount Wisp compares it with its own `BUILD`. If they differ, it runs the install path again, which replaces the service and its files.

## Why this shape

Hashing the service sources and pins means a stale service is caught without a version number to remember to bump. Reinstalling only once per session keeps a failing update from prompting on every page open.

## Steps

1. `mountSystem` calls `sensors.refresh().then(() => sensors.update())` (`apps/desktop/src/lib/pages/System.svelte:70`).
2. `refresh` invokes `sensors_status` (`apps/desktop/src/lib/modules/system.svelte.ts:32-34`, `apps/desktop/src/lib/platform/system.ts:54-61`).
3. `sensors_status` sets `outdated` when `service` is installed and the reply's `build` differs from `BUILD` (`apps/desktop/src-tauri/src/system.rs:307-326`, `:318`). `BUILD` is fixed at compile time (`apps/desktop/src-tauri/src/sensors.rs:14`; `apps/desktop/src-tauri/build.rs:3-17`).
4. `update()` returns unless `outdated` and not yet `updated`; it sets `updated = true` and calls `allow(true)` (`apps/desktop/src/lib/modules/system.svelte.ts:52-56`).
5. `allow(true)` runs the same elevated install (`:58-61`; [sensor-elevation](../objects/machine/sensor-elevation.md)). On failure with `update` true the sheet closes without an error (`:67-69`).
6. `install()` removes the old service and copies the new files (`apps/desktop/src-tauri/src/sensors/service.rs:186-217`), then the reading resumes.

## If you change this

- **Hits:** `build.rs` input list or hashing; `sensors.rs` `BUILD`; `sensors_status`; `Sensors.update` and `allow`; any change to the install path, which this reuses.
- **Does not hit:** `sensor_app/client.rs`, which the hash omits on purpose: the service never calls it; the sampler's temperature loop.

## See

- Objects: [sensor-build-fingerprint](../objects/machine/sensor-build-fingerprint.md), [sensor-pipe](../objects/machine/sensor-pipe.md), [sensor-service](../objects/machine/sensor-service.md)
- Source: `apps/desktop/src-tauri/build.rs`
