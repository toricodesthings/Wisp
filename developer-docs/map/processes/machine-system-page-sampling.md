---
type: process
status: verified
description: System page subscribes, the sampler thread streams frames each second, and unsubscribe stops it
consumes: [../objects/machine/system-page.md, ../objects/machine/system-sampler.md]
produces: [../objects/machine/system-frame.md]
cites: [apps/desktop/src/lib/pages/System.svelte, apps/desktop/src/lib/modules/system.svelte.ts, apps/desktop/src/lib/platform/system.ts, apps/desktop/src-tauri/src/system.rs, apps/desktop/src-tauri/src/system/win.rs]
stamp: 06be91218a9e
---

# System page sampling

The System page turns on a 1 s stream of hardware frames while it is mounted, and the sampler thread stops once no page is listening.

## Input → Movement → Output

The page mounts and calls `watch_system` with a Channel. The first subscriber starts one sampler thread that wakes every second, reads Windows counters, and sends a frame to every channel. Unmount calls `unwatch_system`, and the thread exits on its next tick when no subscriber is left.

## Why this shape

One shared thread means two open System views cost the same as one. Stopping on last unsubscribe is what keeps "near-zero CPU at rest" true when the page is closed (Manifesto law 3).

## Steps

1. `mountSystem` runs `system.follow()` (`apps/desktop/src/lib/pages/System.svelte:67-68`), which calls `watchSystem` (`apps/desktop/src/lib/modules/system.svelte.ts:141-142`).
2. `watchSystem` creates a Channel and invokes `watch_system` (`apps/desktop/src/lib/platform/system.ts:22-31`). Rust inserts the sub and spawns `sampler` only on the first (`apps/desktop/src-tauri/src/system.rs:274-285`).
3. Each loop sleeps 1 s (`apps/desktop/src-tauri/src/system.rs:212`), then exits if the subscriber map is empty (`apps/desktop/src-tauri/src/system.rs:214-219`).
4. Per tick: `net.detail` copies the flag (`apps/desktop/src-tauri/src/system.rs:220`); drives re-read every 30 ticks (`:223-225`); CPU temperature is queried every 2 ticks when enabled (`:226-234`); `hw.sample()` reads counters (`apps/desktop/src-tauri/src/system/win.rs:404-471` via `apps/desktop/src-tauri/src/system.rs:235`); the frame is built (`apps/desktop/src-tauri/src/system.rs:240-246`).
5. The frame is sent to every channel (`apps/desktop/src-tauri/src/system.rs:260-267`).
6. The JS callback sets `live`, bumps `ticks`, and pushes 60-sample histories (`apps/desktop/src/lib/modules/system.svelte.ts:143-155`). `frame` is re-derived (`:114-124`).
7. Unmount runs the cleanup: `stop()` (`apps/desktop/src/lib/pages/System.svelte:72-73`) → `unwatch_system` (`apps/desktop/src/lib/platform/system.ts:32-35`), which drops the id (`apps/desktop/src-tauri/src/system.rs:353-361`).

## If you change this

- **Hits:** `system.rs` sampler loop and subscriber map; `platform/system.ts` `watchSystem`; `modules/system.svelte.ts` `follow()`; `system-frame` types; `tests/system.rs` if helpers change.
- **Does not hit:** `network.rs` pings (they run on their own thread, stopped by `watch_network_detail(false)` at `apps/desktop/src/lib/pages/System.svelte:75`).

## See

- Objects: [system-page](../objects/machine/system-page.md), [system-sampler](../objects/machine/system-sampler.md), [system-frame](../objects/machine/system-frame.md)
- Source: `apps/desktop/src-tauri/src/system.rs`
