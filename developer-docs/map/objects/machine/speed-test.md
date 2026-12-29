---
type: object
cluster: machine
universe: live
status: verified
description: Cloudflare speed test: ping, download and upload phases streamed to the Network tab, with cancel
cites: [apps/desktop/src-tauri/src/speedtest.rs, apps/desktop/src-tauri/src/http.rs, apps/desktop/src/lib/platform/system.ts, apps/desktop/src/lib/modules/system.svelte.ts, apps/desktop/src/lib/modules/system.ts, apps/desktop/src/lib/ui/system/SpeedTest.svelte, apps/desktop/src-tauri/tests/system.rs, apps/desktop/src-tauri/tests/speedtest.rs, apps/desktop/src/lib/settings.ts]
stamp: 2cf93d339e51
---

# Speed test

A user-started measurement of down and up throughput, ping and jitter against `speed.cloudflare.com`. Rust is `speedtest.rs`; the UI state is the `SpeedTest` class (`apps/desktop/src/lib/modules/system.svelte.ts:162`). The result is stored in settings as `lastSpeedTest`.

## Why this shape

The phases run in order and stream `SpeedEvent`s over a Channel. A rolling one-second meter drives the live number, and the plan stops early once a phase has run 8 s, so a fast link does not transfer more than needed.

## Shape

- Constants: host (`apps/desktop/src-tauri/src/speedtest.rs:8`), 90 s request timeout (`:9`), 10 pings (`:10`), download plan (`:16-25`) and upload plan (`:26`), `ENOUGH` = 8 s (`:15`).
- `speed_test` command (`apps/desktop/src-tauri/src/speedtest.rs:356-372`): a `running` swap refuses a second run (`:358-360`), resets `cancel` (`:362`), uses the shared HTTP client (`:366`).
- Run order: `/meta` for the city (`:241-274`), 10 pings with the median and jitter (`:276-299`), download (`:301-315`), upload (`:317-328`), `Done` (`:339-344`).
- Each phase retries once on failure (`twice`, `:139-151`). A final failure sends `Stopped` (`:367-370`).
- `until_cancelled` polls the cancel flag every `STEP` = 100 ms (`:12`, `:112-127`).
- `Meter` reports the last second at most once per 100 ms (`:80-99`). `phase_rate` takes the 90th percentile of requests of at least 10 MB, falling back to all requests (`:228-235`).
- `cancel_speed_test` sets the flag (`:374-377`).
- UI: `SpeedTest.start` (`apps/desktop/src/lib/modules/system.svelte.ts:173-194`), `cancel` (`:196-200`). On `done` it writes `settings.lastSpeedTest` (`:183-191`). Stale events from a cancelled run are ignored by the run counter (`:177`).

## Connected to

- **owns:** none
- **owned-by:** [system-page](system-page.md) (speed view on the Network tab)
- **joins:** `platform/system.ts` `speedTest` and `cancelSpeedTest` (`apps/desktop/src/lib/platform/system.ts:94-107`); settings store for `lastSpeedTest`; HTTP pool `crate::http::client` (`apps/desktop/src-tauri/src/http.rs:9`)
- **looks-like-but-is-not:** [network-rates](network-rates.md), which reads OS counters and never sends a transfer

## If you change this

- **Hits:** `speedtest.rs` (plan, phases, events); `platform/system.ts` `SpeedEvent` union; `modules/system.svelte.ts` `SpeedTest`; `modules/system.ts` `speedResult`; `ui/system/SpeedTest.svelte`; `tests/system.rs` (`speed_stats_and_plan`), `tests/speedtest.rs` (`Meter`); the stored shape `StoredSpeed` in `apps/desktop/src/lib/modules/system.ts:39` and `lib/settings.ts`.
- **Does not hit:** `sensors` code; `network.rs` pings.

## See

- Source: `apps/desktop/src-tauri/src/speedtest.rs`
- Rules: `apps/desktop/src-tauri/AGENTS.md`
