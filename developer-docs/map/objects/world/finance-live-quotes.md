---
type: object
cluster: world
universe: live # live | leftover | ghost
status: verified
description: Rust watch loop: Yahoo REST quotes plus Coinbase, Kraken and Yahoo WebSocket ticks, sent to the UI
cites: [apps/desktop/src-tauri/src/finance.rs, apps/desktop/src-tauri/tests/finance.rs, apps/desktop/tests/unit/lib/modules/finance.test.ts, apps/desktop/src/lib/platform/finance.ts, apps/desktop/src/lib/modules/finance.svelte.ts, apps/desktop/src/lib/pages/Finance.svelte, apps/desktop/src/lib/modules/finance.ts, apps/desktop/src-tauri/src/lib.rs]
stamp: 958898cfcac0
---

# Finance live quotes

A single Rust `watch_loop` owns the market feed: it polls Yahoo quotes over REST, opens WebSocket streams for crypto and other symbols, and emits `finance:quotes`, `finance:ticks` and `finance:status` to the webview once a second. The UI side is `createTauriSource` in `platform/finance.ts`.

## Why this shape

Trades only move the price, so ticks go out as a small price map and the full quote (day range, spark, volume) waits for the next REST refresh (`apps/desktop/src-tauri/src/finance.rs:1358-1370`). The UI is told to watch only when the Finance page is visible, so the feed stops when nobody is looking.

## Shape

- Endpoints: Yahoo spark/chart/search, Kraken OHLC, Yahoo WS, Coinbase WS, Kraken WS: `apps/desktop/src-tauri/src/finance.rs:18-24`.
- Timings: request 5 s, WS connect 10 s, idle 60 s, ping 15 s, grace stop 5 s, "live" window 60 s: `apps/desktop/src-tauri/src/finance.rs:31-37`.
- Commands: `finance_watch` `apps/desktop/src-tauri/src/finance.rs:1661-1684` (first call spawns `watch_loop` at `:1680`; later calls update the config through a `watch` channel); `finance_retry` `:1686-1693`.
- Crypto symbols (ending `-USD`) go to Coinbase, the rest to Yahoo: `Streams::restart` `apps/desktop/src-tauri/src/finance.rs:1472-1491`.
- Kraken WS `run_kraken_stream` (`:1258`) is spawned at `:1495` for crypto symbols Coinbase rejects.
- Config change handling and grace stop: `apps/desktop/src-tauri/src/finance.rs:1644` (`cfg_rx.changed()`), empty list sets a 5 s grace deadline at `:1526`.
- Emits: `finance:status` `:1431`, `finance:quotes` `:1449`, `finance:ticks` `:1452`; emit interval 1 s at `:1624`.
- Status `live` = last tick within 60 s (`:1427`); `error` only after 3 failures (`:1435`).
- UI listeners: `apps/desktop/src/lib/platform/finance.ts:173-199`; `watch` invoke `:103-108`; `mapRustQuote` `:80-97`.
- Store lifecycle: `mount` subscribes and calls `syncWatch` at `apps/desktop/src/lib/modules/finance.svelte.ts:263`; `syncWatch` empties the list when hidden (`:296-297`); `unmount` on the last page close calls `watch([])` `:266-279`; `apps/desktop/src/lib/pages/Finance.svelte:209` (mount) and `:213` (unmount) call them.

## Connected to

- **owns:** the WebSocket streams and REST poll loop (Rust only).
- **owned-by:** none; started lazily by the first `finance_watch`.
- **joins:** [finance-store](finance-store.md) (the store that merges quotes and ticks); [finance-charts](finance-charts.md) (`finance_chart` uses the same symbol list); [finance-sentiment](finance-sentiment.md) and [finance-news](finance-news.md) (separate commands, separate caches).
- **looks-like-but-is-not:** `machine/network` live rates (different process path, `machine/network`); the Spotify/media state, which is `music`.

## If you change this

- **Hits:** `finance.rs` watch loop and its tests (`apps/desktop/src-tauri/tests/finance.rs`); `platform/finance.ts` listeners and payload types (`RustQuotesPayload`, `RustQuote`); `finance.svelte.ts` `mount`/`unmount`; the `finance:*` event names; `Finance.svelte` mount calls.
- **Does not hit:** the persisted quotes cache (`wisp.finance.cache.v1`, see [finance-store](finance-store.md)) and the chart cache, which have their own lifetimes.

## See

- Source: `apps/desktop/src-tauri/src/finance.rs`, `apps/desktop/src/lib/platform/finance.ts`
- Rules: `apps/desktop/src-tauri/AGENTS.md`, `apps/desktop/AGENTS.md`
