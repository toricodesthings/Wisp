---
type: object
cluster: platform
universe: live # live | leftover | ghost
status: verified
description: The Settings → Dev log viewer: DEV-only, merges UI and Rust entries into one filtered list
cites: [apps/desktop/src/lib/dev/DevTab.svelte, apps/desktop/src/lib/dev/bridge.ts, apps/desktop/src/lib/dev/logStore.svelte.ts, apps/desktop/src/lib/platform/log.ts, apps/desktop/src/lib/pages/Settings.svelte, apps/desktop/src/main.ts, apps/desktop/src/lib/logCore.ts, apps/desktop/tests/e2e/dev-bundle.test.ts]
stamp: 19d6deff0517
---

# Dev log tab

The Dev tab is a log viewer inside Settings that shows every UI and Rust log entry in one list. It exists only in dev builds: the code is imported dynamically behind `import.meta.env.DEV`, so production bundles do not contain it.

## Why this shape

A dev-only viewer must not ship. Keeping it behind a dynamic import and a DEV check lets Vite drop it from production output, and `tests/e2e/dev-bundle.test.ts` checks that it did.

## Shape

- Gate, boot: `apps/desktop/src/main.ts:10-12` imports `dev/bridge.ts` only under DEV.
- Gate, Settings: the Dev section is added only under DEV (`apps/desktop/src/lib/pages/Settings.svelte:65`), `DevTab` is imported on demand (`apps/desktop/src/lib/pages/Settings.svelte:70-71`), and rendered behind DEV (`apps/desktop/src/lib/pages/Settings.svelte:709`).
- `startDevLogging` (`apps/desktop/src/lib/dev/bridge.ts:7-15`): sets the UI sink to `logStore.push`, merges Rust history from `logHistory()`, and streams `onRustLog` entries into the store and the console.
- `logStore` (`apps/desktop/src/lib/dev/logStore.svelte.ts:3-29`): a `$state` array capped with `pushRing` at `RING_CAP` (500). `mergeHistory` merges history with ids as keys. `counts` gives totals per level. `clear()` empties the list.
- `DevTab.svelte` uses `filterEntries` and `formatEntryJson` (`apps/desktop/src/lib/dev/DevTab.svelte:2`). Filters are level, side and a free-text query (type `LogFilter` in `logCore.ts`).
- Clear (`apps/desktop/src/lib/dev/DevTab.svelte:56-60`) empties the store and calls `logClear()`, which clears the Rust ring.
- Test: `apps/desktop/tests/e2e/dev-bundle.test.ts:22-41` builds production and fails if `DevTab`, `startDevLogging`, `logStore`, `log_history`, or `Filter scope, service, error` appears in any chunk (`:31`).

## Connected to

- **owns:** none
- **owned-by:** the Settings page (`apps/desktop/src/lib/pages/Settings.svelte`), which mounts it
- **joins:** [frontend-log-factory](frontend-log-factory.md) (sink), [rust-log-layer](rust-log-layer.md) (`log_history`, `log_clear`, `log:entry`)
- **looks-like-but-is-not:** `logStore` is not the Rust ring. It is a UI copy, capped at 500 separately (`apps/desktop/src/lib/logCore.ts:27`).

## If you change this

- **Hits:** `dev/bridge.ts` and `logStore.svelte.ts` for any new sink or event; `logCore.ts` types; `apps/desktop/tests/e2e/dev-bundle.test.ts:31` forbidden list if you rename `DevTab` or `logStore` (update the list, do not delete the check); `apps/desktop/src/lib/pages/Settings.svelte:65-71` and `:709` if you move the gate.
- **Does not hit:** the production build itself. Nothing in the Tauri output needs to change when the tab changes.

## See

- Source: `apps/desktop/src/lib/dev/`
- Rules: `apps/desktop/AGENTS.md`
