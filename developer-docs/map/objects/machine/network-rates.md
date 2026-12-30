---
type: object
cluster: machine
universe: live
status: verified
description: Interface rates every tick; router and internet pings only while the Network tab is open
cites: [apps/desktop/src-tauri/src/network.rs, apps/desktop/src-tauri/src/system.rs, apps/desktop/src/lib/modules/system.ts, apps/desktop/src/lib/modules/systemFixtures.ts, apps/desktop/src/lib/platform/system.ts, apps/desktop/src/lib/pages/System.svelte, apps/desktop/src-tauri/src/speedtest.rs, apps/desktop/src-tauri/tests/system.rs]
stamp: 95dab5c3aa83
---

# Network rates

The `net` part of the System frame: which adapter carries traffic, its live down and up rates, and, only while the Network tab is open, router and internet reachability. Rust names: `network::Sampler` (`apps/desktop/src-tauri/src/network.rs:104`) and the Windows `win` module (`apps/desktop/src-tauri/src/network.rs:161`).

## Why this shape

Rates are cheap and run every tick. Pings are not, so they run on their own thread, started by `detail(true)` and stopped by a flag when the tab closes.

## Shape

- `Net` and `Reach` (`apps/desktop/src-tauri/src/network.rs:6-27`). `delta_rates` returns zero rates when the interface index changes (`apps/desktop/src-tauri/src/network.rs:38-43`).
- `Sampler::detail(on)` starts a thread that pings the gateway and `1.1.1.1` every ~5 s and stores a `Cache` (`apps/desktop/src-tauri/src/network.rs:91-102`, sleep loop `:80-88`). Off sets the stop flag (`:123-127`).
- Until the first ping, `Cache` assumes internet is `Reachable` (`apps/desktop/src-tauri/src/network.rs:56-65`).
- `Sampler::sample` reads the interface each tick (`apps/desktop/src-tauri/src/network.rs:139-142`). Profile name and Wi-Fi signal and the cached pings are added only when detail is on (`apps/desktop/src-tauri/src/network.rs:143-148`).
- Best interface: `GetBestInterfaceEx` toward `1.1.1.1` (`apps/desktop/src-tauri/src/network.rs:168`, `:190-195`). Wi-Fi is `IF_TYPE_IEEE80211` = 71 (`apps/desktop/src-tauri/src/network.rs:174`, `:229`).
- Pings: `IcmpSendEcho`, 1000 ms timeout (`apps/desktop/src-tauri/src/network.rs:273-306`). Router address from `GetBestRoute2` (`apps/desktop/src-tauri/src/network.rs:296-305`). Internet falls back to the connectivity level when the ping fails (`apps/desktop/src-tauri/src/network.rs:303-315`).
- Reachability changes log through `crate::logging::service_event` (`apps/desktop/src-tauri/src/network.rs:68-76`).
- Commands: `watch_network_detail` sets `shared.detail` (`apps/desktop/src-tauri/src/system.rs:287-290`); the sampler copies it each tick (`apps/desktop/src-tauri/src/system.rs:220`).

## Connected to

- **owns:** none
- **owned-by:** [system-sampler](system-sampler.md) (calls `sample` and `detail` every tick)
- **joins:** [system-page](system-page.md) sets detail from the tab (`apps/desktop/src/lib/pages/System.svelte:81-83`); [system-frame](system-frame.md) carries `net`
- **looks-like-but-is-not:** [speed-test](speed-test.md), which measures throughput to Cloudflare; this card only reads the OS counters and sends small pings

## If you change this

- **Hits:** `network.rs`, `system.rs` (`detail` call, `watch_network_detail`), `modules/system.ts` (`Net`, `Reach`, `reachState`), `modules/systemFixtures.ts` (`net` scenes), `tests/system.rs` (`network_rates_read_zero_after_a_counter_reset_or_zero_interval` at `apps/desktop/src-tauri/tests/network.rs:4-22`, `bars_from` at `:26`).
- **Does not hit:** `speedtest.rs`, which has its own `Meter`; `platform/system.ts` `watchNetworkDetail`, which only forwards the flag.

## See

- Source: `apps/desktop/src-tauri/src/network.rs`
- Rules: `apps/desktop/src-tauri/AGENTS.md`
