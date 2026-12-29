---
type: object
cluster: machine
universe: live
status: verified
description: Runs wisp-sensors.exe install or uninstall through one runas prompt; maps the exit code
cites: [apps/desktop/src-tauri/src/sensor_app/client.rs, apps/desktop/src-tauri/src/sensors.rs, apps/desktop/src-tauri/src/system.rs, apps/desktop/src-tauri/src/sensors/service.rs, apps/desktop/src-tauri/windows/hooks.nsh, apps/desktop/src/lib/platform/system.ts, apps/desktop/src/lib/ui/system/ConsentSheet.svelte, apps/desktop/src-tauri/src/bin/wisp-sensors.rs, apps/desktop/src-tauri/tests/sensors.rs]
stamp: 6c71e275bc7c
---

# Sensor elevation

The one path by which the unelevated Wisp process gets the sensor service installed or removed: `ShellExecuteExW` with the `runas` verb on the `wisp-sensors.exe` beside Wisp, then a wait for its exit code.

## Why this shape

Installing a LocalSystem service and PawnIO needs administrator rights. Wisp asks Windows for that once, through its own approval prompt, and keeps no elevated process.

## Shape

- `client::elevate(verb)` (`apps/desktop/src-tauri/src/sensor_app/client.rs:55-135`): finds `wisp-sensors.exe` next to the running exe and fails with `FILES_MISSING` if absent (`:56-69`). Launches with `lpVerb` = `runas`, `SW_HIDE` (`:72-80`). Cancelled prompt maps to `DECLINED` (`:82-83`). Waits for the process and reads its exit code (`:108-114`).
- Trust boundary, as the code shows: the program launched elevated is the `wisp-sensors.exe` found beside the running Wisp (`apps/desktop/src-tauri/src/sensor_app/client.rs:56-59`). Only existence is checked before `runas` (`:59-69`); there is no hash or signature check in this file.
- Verbs come only from two commands: `sensors_allow` → `"install"` (`apps/desktop/src-tauri/src/system.rs:344-347`) and `sensors_remove` → `"uninstall"` (`:349-352`). Both go through `elevated` (`apps/desktop/src-tauri/src/system.rs:329-342`), which runs `elevate` on a blocking thread.
- Exit codes (`apps/desktop/src-tauri/src/sensors.rs:20-23`): `OK` 0, `DECLINED` 1223, `PAWNIO_FAILED` 2, `SERVICE_FAILED` 3, `FILES_MISSING` 4. `outcome()` turns them into the one-line reason the sheet shows (`apps/desktop/src-tauri/src/sensor_app.rs`, which also holds `DECLINED`); any other code reads "Windows stopped the install".
- The `wisp-sensors.exe` entry treats any argument other than `install` or `uninstall` as the service run (`apps/desktop/src-tauri/src/bin/wisp-sensors.rs:9-12`).
- Uninstall also runs from the NSIS pre-uninstall hook when the `WispSensors` service key exists, with `runas` on `$INSTDIR\wisp-sensors.exe uninstall` (`apps/desktop/src-tauri/windows/hooks.nsh:3-6`).
- The front end maps `"declined"` separately (`apps/desktop/src/lib/platform/system.ts:62-73`; see [cpu-temperature-consent](cpu-temperature-consent.md)).

## Connected to

- **owns:** none
- **owned-by:** none
- **joins:** [sensor-service](sensor-service.md) (what runs elevated); [cpu-temperature-consent](cpu-temperature-consent.md) (the caller); [sensor-build-fingerprint](sensor-build-fingerprint.md) (the same install path is reused for a service update)
- **looks-like-but-is-not:** `platform/system.ts` `fire()` helper, which sends non-elevated commands and only logs their errors; `sensors_*` commands are awaited and their errors surfaced

## If you change this

- **Hits:** `sensor_app/client.rs` (`elevate`); `sensor_app.rs` (`outcome`, `DECLINED`); `sensors.rs` (the other codes); `system.rs` (`elevated`, `sensors_allow`, `sensors_remove`); `bin/wisp-sensors.rs` (dispatch); `windows/hooks.nsh` (uninstall hook uses the same verb); `tests/sensors.rs` (`replies_parse_and_exit_codes_map`); `ConsentSheet.svelte` and `Settings.svelte` if messages change.
- **Does not hit:** the pipe protocol (`sensor-pipe`); the PawnIO files (`pawnio-bundle`).

## See

- Source: `apps/desktop/src-tauri/src/sensor_app/client.rs`
- Rules: `apps/desktop/src-tauri/AGENTS.md`
