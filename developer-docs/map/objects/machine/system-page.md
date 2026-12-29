---
type: object
cluster: machine
universe: live
status: verified
description: The System page and its store: subscribes to frames, keeps 60 s history, hosts the sheets and tabs
cites: [apps/desktop/src/lib/pages/System.svelte, apps/desktop/src/lib/pages/Settings.svelte, apps/desktop/src/lib/mascot/mood.ts, apps/desktop/src/lib/modules/system.svelte.ts, apps/desktop/src/lib/platform/system.ts, apps/desktop/src/lib/ui/system/ConsentSheet.svelte, apps/desktop/src-tauri/src/system.rs]
stamp: 27843ed89952
---

# System page

The island page that shows CPU, GPU, Memory, Network and the overview. The page is `pages/System.svelte`; its state is the `System` class in `modules/system.svelte.ts` (`system` export).

## Why this shape

The page subscribes only while mounted. Mount and unmount run through one attachment, so leaving the page stops the sampler's work, closes the consent sheet, turns off the network detail and cancels a running speed test.

## Shape

- `mountSystem` (`apps/desktop/src/lib/pages/System.svelte:73-85`): `system.follow()`, `cpuTemperature(settings.cpuTemperature)`, `sensors.refresh().then(update)`, `powerMode()`. Cleanup stops the watch, `sensors.close()`, `watchNetworkDetail(false)`, `speed.cancel()` (`:78-84`).
- `watchNetwork` turns detail on only on the Network tab (`apps/desktop/src/lib/pages/System.svelte:87-89`).
- Tabs: `over`, `cpu`, `gpu`, `mem`, `net` (`apps/desktop/src/lib/pages/System.svelte:46`); leaving Network cancels the speed test (`:62-63`).
- `System.follow()` calls `watchSystem` and pushes 60-sample histories for cpu, gpu, mem, down, up (`apps/desktop/src/lib/modules/system.svelte.ts:142-157`, `:104`).
- Dock: power mode picker (`apps/desktop/src/lib/pages/System.svelte:91-95`, reverts when `setPowerMode` returns false) and Task Manager button (`:153`).
- `ConsentSheet` is mounted inside the body (`apps/desktop/src/lib/pages/System.svelte:138`).
- Fixture fallback in preview only: `apps/desktop/src/lib/modules/system.svelte.ts:108-113`.

## Connected to

- **owns:** [power-mode](power-mode.md) (dock picker), [network-rates](network-rates.md) (Network tab), [speed-test](speed-test.md) (Network tab, speed view), [cpu-temperature-consent](cpu-temperature-consent.md) (sheet and Allow buttons)
- **owned-by:** the island shelf (`island/shelf` in `apps/desktop/src/lib/island/Shelf.svelte`)
- **joins:** [system-sampler](system-sampler.md) through `watch_system` and `unwatch_system` (`apps/desktop/src/lib/platform/system.ts:16-34`, `apps/desktop/src-tauri/src/system.rs:272-286`, `apps/desktop/src-tauri/src/system.rs:354-362`); `mascot/mood` via `systemMood` (`apps/desktop/src/lib/mascot/mood.ts:100-107`)
- **looks-like-but-is-not:** `pages/Settings.svelte` privacy group, which holds the CPU temperature toggle and Remove button for the same sensor service (`apps/desktop/src/lib/pages/Settings.svelte:575-576`, `:56`)

## If you change this

- **Hits:** `pages/System.svelte`, `modules/system.svelte.ts`, `ui/system/*`, `island/Shelf.svelte` layout `horizon` props, `tests/unit/lib/modules/system.test.ts` (pure helpers only).
- **Does not hit:** `system.rs` (the page is a subscriber, not the sampler).

## See

- Source: `apps/desktop/src/lib/pages/System.svelte`
- Rules: `apps/desktop/AGENTS.md`
