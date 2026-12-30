---
type: object
cluster: machine
universe: live
status: verified
description: The Allow sheet, Sensors store and Settings toggle gating CPU temperature and its service
cites: [apps/desktop/src/lib/modules/system.svelte.ts, apps/desktop/src/lib/ui/system/ConsentSheet.svelte, apps/desktop/src/lib/platform/system.ts, apps/desktop/src/lib/pages/Settings.svelte, apps/desktop/src/lib/settings.ts, apps/desktop/src-tauri/src/system.rs, apps/desktop/src-tauri/src/sensors.rs, apps/desktop/tests/unit/lib/modules/system.test.ts]
stamp: 3064ba0c3e89
---

# CPU temperature consent

The user-facing gate for CPU temperature: a sheet that explains what gets installed, the `Sensors` store that drives it, and the Settings → Privacy toggle and Remove button. The Rust commands are `cpu_temperature`, `sensors_status`, `sensors_allow`, `sensors_remove`.

## Why this shape

Approval is asked once, at the moment of Allow, because installing needs Windows elevation. After the service exists, Allow only turns the reading back on (no second prompt).

## Shape

- `Sensors` store (`apps/desktop/src/lib/modules/system.svelte.ts:23-89`): `sheet` steps `ask | waiting | declined | error` (`:21`, `:25`); `ask()` shows the sheet unless `status.service` is set, in which case it calls `on()` (`:42-45`); `on()` sets `settings.cpuTemperature = true` and calls `cpuTemperature(true)` (`:36-40`); `allow()` runs the install (`:58-75`); `remove()` runs the uninstall and refreshes status (`:77-81`).
- `ConsentSheet.svelte`: the `ask` step text (`:50-77`), Allow → `sensors.allow()` (`:80`), `waiting` (`:82-87`), `declined` and `error` with Try again (`:88-100`). Escape closes (`:20-23`).
- `platform/system.ts`: `cpuTemperature` (`:48`), `sensorsStatus` (`:54-61`), `sensors(verb)` returns `null`, `"declined"` or the reason (`:62-73`).
- Settings: toggle labelled "CPU temperature" bound to `settings.cpuTemperature` (`apps/desktop/src/lib/pages/Settings.svelte:573-574`); Remove calls `sensors.remove()` (`:56`); status refresh on attach (`:588`).
- Setting default is `true` (`apps/desktop/src/lib/settings.ts:76`). That only lets the sampler ask the pipe; no reading exists until the user Allows the elevated install, which creates the service.
- `cpu_temperature` stores the flag the sampler reads (`apps/desktop/src-tauri/src/system.rs:305-307`). `sensors_status` (`apps/desktop/src-tauri/src/system.rs:306-326`), `sensors_allow` = install (`:343-346`), `sensors_remove` = uninstall (`:348-351`).

## Connected to

- **owns:** none
- **owned-by:** [system-page](system-page.md) (mounts the sheet; Allow buttons on Overview and Detail)
- **joins:** [system-sampler](system-sampler.md) reads the flag (`apps/desktop/src-tauri/src/system.rs:226`); [sensor-elevation](sensor-elevation.md) runs the install/uninstall; [sensor-build-fingerprint](sensor-build-fingerprint.md) drives the automatic refresh
- **looks-like-but-is-not:** the `SensorStatus.service` flag, which only says the service is registered; it is not consent to read temperatures

## If you change this

- **Hits:** `modules/system.svelte.ts` (`Sensors`), `ui/system/ConsentSheet.svelte` copy (it states what is installed; keep it true), `platform/system.ts`, `pages/Settings.svelte` privacy group, `system.rs` command bodies, `lib/settings.ts` default, `tests/unit/lib/modules/system.test.ts` (`systemMood` sheet mapping).
- **Does not hit:** the PawnIO driver itself (see [pawnio-bundle](pawnio-bundle.md)); the sampler's query loop (see [system-sampler](system-sampler.md)).

## See

- Source: `apps/desktop/src/lib/modules/system.svelte.ts`
- Rules: `apps/desktop/AGENTS.md`, `apps/desktop/src-tauri/AGENTS.md`
