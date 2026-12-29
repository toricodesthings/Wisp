---
type: object
cluster: machine
universe: live
status: verified
description: Windows power mode (efficiency, balanced, performance) read and set through powrprof overlay schemes
cites: [apps/desktop/src-tauri/src/system.rs, apps/desktop/src-tauri/src/system/win.rs, apps/desktop/src/lib/modules/system.ts, apps/desktop/src/lib/platform/system.ts, apps/desktop/src/lib/pages/System.svelte, apps/desktop/src/lib/ui/system/PowerMode.svelte, apps/desktop/src-tauri/tests/system.rs]
stamp: f3c319435ba4
---

# Power mode

The three-way picker in the System dock that reads and changes Windows' active power overlay. The product words are "Best power efficiency", "Balanced" and "Best performance" (`apps/desktop/src/lib/modules/system.ts:7-11`).

## Why this shape

Windows exposes this as an overlay GUID, so the UI speaks three stable ids and Rust maps them to GUIDs. The picker reverts if Windows refuses the change.

## Shape

- Ids and GUIDs: `GUID_EFFICIENCY`, `GUID_BALANCED` (all zeros), `GUID_PERFORMANCE` (`apps/desktop/src-tauri/src/system.rs:157-159`). `guid_for` (`:161-168`) and `id_for` (`:170-177`) convert both ways.
- `power_mode` command (`apps/desktop/src-tauri/src/system.rs:363-374`) returns an id or `None` (non-Windows returns `None`, `:372-373`).
- `set_power_mode` (`apps/desktop/src-tauri/src/system.rs:376-390`) rejects unknown ids with "unknown power mode" before any Windows call (`:378`).
- `apps/desktop/src-tauri/src/system/win.rs:505-524` loads `powrprof.dll` once and resolves `PowerGetEffectiveOverlayScheme` and `PowerSetActiveOverlayScheme`. `apps/desktop/src-tauri/src/system/win.rs:526-540` reads and sets; a non-zero result returns "Windows would not change the power mode".
- UI: `pages/System.svelte` reads on mount (`:77`), `pickPower` sets optimistically and reverts when `setPowerMode` returns false (`:91-95`). `ui/system/PowerMode.svelte` takes `mode` and `onpick` (`:7-8`).
- Browser preview: `platform/system.ts` returns `"balanced"` and `true` without Tauri (`apps/desktop/src/lib/platform/system.ts:85`).

## Connected to

- **owns:** none
- **owned-by:** [system-page](system-page.md) (dock)
- **joins:** `platform/system.ts` `powerMode` and `setPowerMode` (`:76-93`)
- **looks-like-but-is-not:** the Windows power plan settings UI; Wisp only switches the overlay

## If you change this

- **Hits:** `system.rs` ids and GUID table; `win.rs` powrprof calls; `modules/system.ts` `POWER_MODES` (labels and ids must stay in step with Rust); `platform/system.ts`; `PowerMode.svelte`; `tests/system.rs` (`power_guids_round_trip_and_drive_letters_are_strict`).
- **Does not hit:** the sampler; the sensor service.

## See

- Source: `apps/desktop/src-tauri/src/system.rs`
- Rules: `apps/desktop/src-tauri/AGENTS.md`
