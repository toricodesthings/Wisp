---
type: process
status: verified
description: Allow runs an elevated install, then the sampler reads temperature through the pipe
consumes: [../objects/machine/cpu-temperature-consent.md, ../objects/machine/sensor-elevation.md, ../objects/machine/sensor-service.md]
produces: [../objects/machine/sensor-pipe.md, ../objects/machine/system-frame.md]
cites: [apps/desktop/src/lib/ui/system/ConsentSheet.svelte, apps/desktop/src/lib/modules/system.svelte.ts, apps/desktop/src/lib/platform/system.ts, apps/desktop/src-tauri/src/system.rs, apps/desktop/src-tauri/src/sensor_app/client.rs, apps/desktop/src-tauri/src/sensors/service.rs, apps/desktop/src-tauri/src/sensors.rs]
stamp: 0d236dcc41ff
---

# CPU temperature setup

Allow turns into one Windows approval, a LocalSystem service, and then a temperature in every frame.

## Input → Movement → Output

The user presses Allow on the sheet. Wisp asks Windows to run `wisp-sensors.exe install` elevated; the installer adds PawnIO if needed and registers the service. The sampler then asks the service over the pipe every two seconds and puts the reading into each frame.

## Why this shape

Only the service ever holds PawnIO. Wisp never elevates a long-lived process, so the approval is one prompt for one install.

## Steps

1. Allow calls `sensors.allow()` (`apps/desktop/src/lib/ui/system/ConsentSheet.svelte:78`), which sets the sheet to waiting and calls `runSensors("allow")` (`apps/desktop/src/lib/modules/system.svelte.ts:58-61`).
2. `sensors("allow")` invokes `sensors_allow` (`apps/desktop/src/lib/platform/system.ts:62-66`) → `elevated("install")` on a blocking thread (`apps/desktop/src-tauri/src/system.rs:344-347`, `:329-335`).
3. `client::elevate` finds `wisp-sensors.exe` beside Wisp and launches it with `runas` (`apps/desktop/src-tauri/src/sensor_app/client.rs:75-100`). A cancelled prompt returns `DECLINED` (`:82-83`).
4. Elevated `install`: installs PawnIO if absent (`apps/desktop/src-tauri/src/sensors/service.rs:187-202`), removes any old service (`:203`), copies exe and modules to Program Files (`:204-212`), creates and starts the service (`:213`, `:142-176`).
5. The exit code maps to a reason (`apps/desktop/src-tauri/src/sensor_app.rs`). On success `on()` sets `settings.cpuTemperature` and calls `cpuTemperature(true)` (`apps/desktop/src/lib/modules/system.svelte.ts:36-40`, `:63-64`).
6. The sampler queries the pipe every 2 ticks (`apps/desktop/src-tauri/src/system.rs:227-235`; `apps/desktop/src-tauri/src/sensor_app/client.rs:19-52`). The service reads the one `T` byte and replies with JSON (`apps/desktop/src-tauri/src/sensors/service.rs:483-484`).
7. A reply with `cpu` sets `cpu.temp` and `tmax` (`apps/desktop/src-tauri/src/system.rs:237-240`). The first reading clears `awaiting` and sets `fresh` (`apps/desktop/src/lib/modules/system.svelte.ts:83-88`).

## If you change this

- **Hits:** the sheet copy (`ConsentSheet.svelte`, it describes the install); `sensor_app/client.rs` `elevate`; `sensors/service.rs` install; `sensor_app.rs` `outcome`; `system.rs` `elevated`; `platform/system.ts` `sensors`; the pipe protocol if the reply changes.
- **Does not hit:** the Settings toggle alone (it only flips the flag, `apps/desktop/src/lib/pages/Settings.svelte:575-576`).

## See

- Objects: [cpu-temperature-consent](../objects/machine/cpu-temperature-consent.md), [sensor-elevation](../objects/machine/sensor-elevation.md), [sensor-service](../objects/machine/sensor-service.md), [sensor-pipe](../objects/machine/sensor-pipe.md)
- Source: `apps/desktop/src-tauri/src/sensor_app/client.rs`
