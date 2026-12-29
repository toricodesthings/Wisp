---
type: object
cluster: machine
universe: live
status: verified
description: WispSensors service (wisp-sensors.exe): the only code that opens PawnIO and reads temperature
cites: [apps/desktop/src-tauri/src/sensors/service.rs, apps/desktop/src-tauri/src/sensors.rs, apps/desktop/src-tauri/src/bin/wisp-sensors.rs, apps/desktop/src-tauri/tests/sensors.rs, apps/desktop/src-tauri/build.rs, apps/desktop/src-tauri/src/system.rs]
stamp: a4776abd10ae
---

# Sensor service (WispSensors)

`wisp-sensors.exe` run as a Windows service named `WispSensors`. It loads a PawnIO module, reads CPU temperature registers and answers the named pipe. Source is `sensors/service.rs`; the entry point is `bin/wisp-sensors.rs`. The product calls it "the Wisp sensor service"; the code says `WispSensors`, `wisp-sensors`.

## Why this shape

Wisp itself never opens the PawnIO device. Only the service does, from a copy in Program Files that only administrators can write. Wisp only installs it and asks it questions.

## Shape

- Entry: `main` dispatches `install`, `uninstall`, otherwise runs the service dispatcher (`apps/desktop/src-tauri/src/bin/wisp-sensors.rs:7-13`). `run` (`apps/desktop/src-tauri/src/sensors/service.rs:572-585`).
- Install (`apps/desktop/src-tauri/src/sensors/service.rs:186-217`): installs PawnIO if missing (`:187-190`), records `PawnIOByWisp = 1` only when Wisp installed it (`:191-201`), removes any existing service (`:203`), copies its own exe and the two `.bin` modules to `%ProgramFiles%\Wisp Sensors` (`:73-75`, `:204-212`), creates and starts the service with auto start and no account given (`:142-176`, `:153`, `:159`).
- Trust boundary, as the code shows: the elevated install copies whatever `current_exe()` and `pawnio/*.bin` sit beside the running Wisp (`apps/desktop/src-tauri/src/sensors/service.rs:204-209`, `:73-75`). It checks existence, not hash or signature, and that directory is not verified at copy time.
- Install and uninstall also run `pawnio/PawnIO_setup.exe -install|-uninstall -silent` from the same folder beside Wisp, elevated (`apps/desktop/src-tauri/src/sensors/service.rs:178-183`, `:187-190`, `:223`).
- Uninstall (`apps/desktop/src-tauri/src/sensors/service.rs:220-227`): stops and deletes the service, removes that folder, and removes PawnIO only if `PawnIOByWisp` is set (`:223-225`).
- Driver: opens `\\?\GLOBALROOT\Device\PawnIO` and loads `AMDFamily17.bin` or `IntelMSR.bin` by chip (`apps/desktop/src-tauri/src/sensors/service.rs:290-321`, `:371-375`, `:39`). Chip detection by CPUID (`:236-265`). AMD reads SMN `0x59800` (`:382-386`); Intel reads MSR `0x1A2`, `0x1B1` or `0x19C` (`:388-395`). A shortcut note on the Intel path is at `:387`.
- SMN access is serialised with the named mutex `Global\Access_PCI` (`:343-363`); its SDDL grants Everyone synchronise and query (`:348`, `:347` comment).
- Read result: `Reply` with `reason` `unsupported`, `pawnio-missing` or `busy` when no reading (`:365-406`).
- Pipe server and request handling: [sensor-pipe](sensor-pipe.md).

## Connected to

- **owns:** none
- **owned-by:** none (installed by [sensor-elevation](sensor-elevation.md))
- **joins:** [sensor-pipe](sensor-pipe.md) (its clients are the sampler, `system.rs:230`, and `sensors_status`, `system.rs:319`, both through `client::query`); [pawnio-bundle](pawnio-bundle.md) (the module files and setup exe it uses)
- **looks-like-but-is-not:** `sensors.rs`, which is shared by Wisp and the service and holds only pure helpers (`amd_tdie`, `intel_temp`, `pawn_input`) and constants

## If you change this

- **Hits:** `sensors/service.rs`; `sensors.rs` helpers it calls; `bin/wisp-sensors.rs`; the BUILD inputs in `build.rs` (service.rs is one of them, see [sensor-build-fingerprint](sensor-build-fingerprint.md)); `tests/sensors.rs`; `sensor-pipe` if the reply shape changes.
- **Does not hit:** the Settings toggle or the sheet copy (`cpu-temperature-consent`), unless the behaviour they describe changes.

## See

- Source: `apps/desktop/src-tauri/src/sensors/service.rs`
- Rules: `apps/desktop/src-tauri/AGENTS.md`
