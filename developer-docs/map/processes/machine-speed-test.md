---
type: process
status: verified
description: Speed test streams ping, download and upload over a Channel; cancel stops it within 100 ms
consumes: [../objects/machine/speed-test.md]
produces: [../objects/machine/speed-test.md]
cites: [apps/desktop/src-tauri/src/speedtest.rs, apps/desktop/src/lib/modules/system.svelte.ts, apps/desktop/src/lib/platform/system.ts, apps/desktop/src/lib/ui/system/SpeedTest.svelte]
stamp: ea295f86a088
---

# Speed test run and cancel

The user starts a measurement that streams phase results to the Network tab and stores the result; Cancel or leaving the tab stops it.

## Input → Movement → Output

Start invokes `speed_test` with an event Channel. Rust runs `/meta`, ten pings, a download plan and an upload plan, streaming live rates, then sends `done`. The UI saves the result to settings. Cancel sets an atomic flag that every in-flight request checks within 100 ms.

## Why this shape

A single Channel carries every phase, so the UI needs no polling. Stopping on an atomic flag rather than dropping the future keeps the phase error handling in one place.

## Steps

1. Start button calls `speed.start()` (`apps/desktop/src/lib/ui/system/SpeedTest.svelte:84`), which invokes `speedTest` (`apps/desktop/src/lib/modules/system.svelte.ts:172-175`, `apps/desktop/src/lib/platform/system.ts:95-106`).
2. `speed_test` refuses a second run (`apps/desktop/src-tauri/src/speedtest.rs:357-359`), resets `cancel` (`:361`), and runs with the shared client (`:365`).
3. `run` fetches `/meta` and emits `server` (`apps/desktop/src-tauri/src/speedtest.rs:240-273`); ten pings give `ping` (`:275-298`).
4. Download phase: plan sizes, stopping after 8 s (`:300-314`); upload phase likewise (`:316-327`). Each request is wrapped by `until_cancelled` (`:111-126`, step 100 ms) and retried once (`:138-150`).
5. Live numbers come from `Meter` (`:80-98`, `:212-224`). `done` is emitted (`:338-343`); the UI stores `settings.lastSpeedTest` (`apps/desktop/src/lib/modules/system.svelte.ts:182-190`).
6. Cancel: `speed.cancel()` (`:195-199`) → `cancel_speed_test` sets the flag (`apps/desktop/src-tauri/src/speedtest.rs:373-376`). The in-flight `until_cancelled` returns `Cancelled` on its next tick (`:121`). Cancelled runs send no `stopped` event (`:366-369` only handles `Failed`). The UI ignores stale events by run counter (`apps/desktop/src/lib/modules/system.svelte.ts:176`).

## If you change this

- **Hits:** `speedtest.rs` phases and constants; `SpeedEvent` in Rust and `SpeedEvent` in `platform/system.ts`; `SpeedTest` store; `SpeedTest.svelte`; `tests/system.rs` and `tests/speedtest.rs`.
- **Does not hit:** `network.rs` reachability pings.

## See

- Objects: [speed-test](../objects/machine/speed-test.md)
- Source: `apps/desktop/src-tauri/src/speedtest.rs`
