---
type: process
status: verified
description: The Finance page starts the Rust market feed on mount and stops it after the last page closes
consumes: [../objects/world/finance-live-quotes.md, ../objects/world/finance-store.md]
produces: [../objects/world/finance-store.md]
cites: [apps/desktop/src/lib/modules/finance.svelte.ts, apps/desktop/src/lib/platform/finance.ts, apps/desktop/src/lib/pages/Finance.svelte, apps/desktop/src-tauri/src/finance.rs]
cluster: world
stamp: fd2f1170353e
---

# Finance watch lifecycle

Opening the Finance page subscribes to the store's Tauri events and asks Rust to watch the pinned symbols. Closing it (or hiding the page) tells Rust to watch an empty list, and Rust stops the streams after a short grace period.

## Input → Movement → Output

Page mount calls `mount(hidden)`. The store subscribes to `finance:quotes`, `finance:ticks` and `finance:status`, then calls `finance_watch`. Rust spawns the streams and emits. Unmount drops the listeners and sends `finance_watch([])`, and Rust tears down the streams after 5 s if nothing reactivates them.

## Why this shape

Only the first mount subscribes and only the last unmount unsubscribes (`activeCount`), so two views share one feed. The empty watch list is the off switch: no separate stop command exists.

## Steps

1. Page mounts: `apps/desktop/src/lib/pages/Finance.svelte:209` calls `finance.mount(hidden)`.
2. Listeners attached once: `apps/desktop/src/lib/modules/finance.svelte.ts:234-257`; `syncWatch` sends the symbol list (or `[]` when hidden): `:296-299`.
3. Rust `finance_watch` spawns `watch_loop` on first call, else updates its config: `apps/desktop/src-tauri/src/finance.rs:1661-1684`.
4. Streams start per market; config change restarts them: `apps/desktop/src-tauri/src/finance.rs:1465-1509`, `:1644-1649`.
5. Ticks and quotes emitted once a second when dirty: `apps/desktop/src-tauri/src/finance.rs:1440-1454`; the store merges them: `apps/desktop/src/lib/modules/finance.svelte.ts:240-250`.
6. Last unmount: listeners removed, quotes flushed, `watch([])`: `apps/desktop/src/lib/modules/finance.svelte.ts:266-279`; `apps/desktop/src/lib/pages/Finance.svelte:213`.
7. Rust grace stop after an empty list: `apps/desktop/src-tauri/src/finance.rs:1526`, `GRACE_STOP_SECS` at `:36`.

## If you change this

- **Hits:** `activeCount` logic in `finance.svelte.ts`; `finance_watch` empty-list handling; `GRACE_STOP_SECS`; the three event names in `platform/finance.ts`.
- **Does not hit:** chart and sentiment calls, which are one-shot invokes and do not hold the stream open.

## See

- Objects: [finance-live-quotes](../objects/world/finance-live-quotes.md), [finance-store](../objects/world/finance-store.md)
- Source: `apps/desktop/src-tauri/src/finance.rs`, `apps/desktop/src/lib/modules/finance.svelte.ts`
