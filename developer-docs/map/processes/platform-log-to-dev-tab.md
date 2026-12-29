---
type: process
status: verified
description: A log line from Rust or the UI reaches the Settings → Dev list, redacted on the way
consumes: [../objects/platform/rust-log-layer.md, ../objects/platform/frontend-log-factory.md, ../objects/platform/secret-redaction.md, ../objects/platform/http-client-pool.md]
produces: [../objects/platform/dev-log-tab.md]
cites: [apps/desktop/src-tauri/src/logging.rs, apps/desktop/src-tauri/src/http.rs, apps/desktop/src/lib/log.ts, apps/desktop/src/lib/platform/log.ts, apps/desktop/src/lib/dev/bridge.ts, apps/desktop/src/lib/dev/logStore.svelte.ts, apps/desktop/src/lib/dev/DevTab.svelte]
stamp: d290a82d5125
---

# platform-log-to-dev-tab

A log call in Rust or in the UI becomes a redacted `LogEntry` in the Dev tab's list, and nowhere else in a production build.

## Input → Movement → Output

A caller logs with a `kind` (or calls `createLogger`), and the entry is redacted on the way in. In debug Rust it is pushed to a 500-entry ring and emitted as `log:entry`; in the UI it goes to the sink the bridge set. The bridge merges both into `logStore`, and `DevTab` filters that list. Production builds stop at the first check.

## Why this shape

Redaction happens before storage, so the ring, the event and the store only ever hold clean data. The DEV gate means the tab and its store are never bundled.

## Steps

1. Rust: `apps/desktop/src-tauri/src/http.rs:32` or `:44` calls `logging::http_done`, which calls `tracing::info!`/`warn!`/`error!` with `kind = "http"` (`apps/desktop/src-tauri/src/logging.rs:219-269`).
2. Rust: `WispLayer::on_event` (`apps/desktop/src-tauri/src/logging.rs:512`) drops INFO without a `kind` (`:521-526`) and redacts the message and fields (`:539`, `:456-498`).
3. Rust: `DevSink::push` (`apps/desktop/src-tauri/src/logging.rs:404`) writes the ring and emits `log:entry` (`:411`) when the app is attached (`:211`).
4. UI, Rust side: `apps/desktop/src/lib/platform/log.ts:21-25` listens to `log:entry`. `apps/desktop/src/lib/dev/bridge.ts:12-15` pushes into `logStore` and prints.
5. UI, own logs: `apps/desktop/src/lib/log.ts:102-106` (`ext`) → `record` (`:52`) redacts (`:80-81`) → `dispatch` (`:87`) returns early outside DEV (`:88`), else calls `devSink` (`:90-91`), which `apps/desktop/src/lib/dev/bridge.ts:10` set.
6. History: `apps/desktop/src/lib/dev/bridge.ts:11` calls `logHistory()` (`apps/desktop/src/lib/platform/log.ts:5-12`), which invokes `log_history` (`apps/desktop/src-tauri/src/logging.rs:621`).
7. `apps/desktop/src/lib/dev/logStore.svelte.ts:20-22` caps at `RING_CAP` (500) via `pushRing`.
8. `apps/desktop/src/lib/dev/DevTab.svelte:2` filters with `filterEntries`; Clear calls `logClear()` (`:56-60`).
9. Production: `main.ts:10-12` imports the bridge only under DEV, and `log_history` returns empty in release (`apps/desktop/src-tauri/src/logging.rs:621-630`).

## If you change this

- **Hits:** `logging.rs` (entry shape, redaction, ring); `logCore.ts` (`LogEntry` type); `bridge.ts`; `logStore.svelte.ts`; `tests/e2e/dev-bundle.test.ts`.
- **Does not hit:** the HTTP call sites themselves. They keep calling `logged_send`.

## See

- Objects: [rust-log-layer](../objects/platform/rust-log-layer.md), [frontend-log-factory](../objects/platform/frontend-log-factory.md), [secret-redaction](../objects/platform/secret-redaction.md), [http-client-pool](../objects/platform/http-client-pool.md), [dev-log-tab](../objects/platform/dev-log-tab.md)
- Source: `apps/desktop/src-tauri/src/logging.rs`, `apps/desktop/src/lib/dev/bridge.ts`
