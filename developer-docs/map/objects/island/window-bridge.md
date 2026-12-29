---
type: object
cluster: island
universe: live # live | leftover | ghost
status: verified
description: src/lib/platform/window.ts, the typed JS wrapper over island, controls and cursor IPC and events
cites: [apps/desktop/src/lib/platform/window.ts, apps/desktop/src-tauri/src/lib.rs, apps/desktop/src-tauri/src/island.rs, apps/desktop/src-tauri/src/controls.rs, apps/desktop/src/lib/log.ts, apps/desktop/src/lib/island/Island.svelte, apps/desktop/src/lib/modules/weather.svelte.ts, apps/desktop/src/lib/platform/system.ts, apps/desktop/src/lib/platform/media.ts]
stamp: 8008bae5fe7e
---

# Window bridge

`platform/window.ts` is the only place the UI calls Tauri for the island: each export wraps one `invoke` or one `listen`, guards on `isTauri()`, and logs IPC failures with the command name.

## Why this shape

The UI must run in a browser preview with no Tauri. Every wrapper returns early when `isTauri()` is false, so the components never branch on the environment. Failures log through `createLogger` rather than throwing into the glass.

## Shape

Commands (JS name -> Rust handler, registered in `apps/desktop/src-tauri/src/lib.rs:144-154`):

- `fit` -> `island::fit` (`apps/desktop/src/lib/platform/window.ts:27`; `apps/desktop/src-tauri/src/island.rs:161`). `fitSize` dedupes identical sizes (`apps/desktop/src/lib/platform/window.ts:20`).
- `focus` -> `island::focus` (`apps/desktop/src/lib/platform/window.ts:46`; `apps/desktop/src-tauri/src/island.rs:189`).
- `watch_outside`, `watch_typing` -> `island::watch_outside`, `watch_typing` (`apps/desktop/src/lib/platform/window.ts:59`, `:72`).
- `follow_cursor` -> `island::follow_cursor` (`apps/desktop/src/lib/platform/window.ts:85`); `subscribe_cursor` -> `island::subscribe_cursor` with a `Channel` (`apps/desktop/src/lib/platform/window.ts:92-93`).
- `set_hide_fullscreen` -> `island::set_hide_fullscreen` (`apps/desktop/src/lib/platform/window.ts:113`).
- `report_use` -> `power::report_use` (`apps/desktop/src/lib/platform/window.ts:106`): in use, and whether a timer counts.
- `idle_seconds` -> `island::idle_seconds` (`apps/desktop/src/lib/platform/window.ts:123`).
- `autostart` -> `controls::autostart` (`apps/desktop/src/lib/platform/window.ts:133`); `quit` -> `controls::quit` (`apps/desktop/src/lib/platform/window.ts:142`).
- `locate` -> `location::locate` (`apps/desktop/src/lib/platform/window.ts:148`). This wrapper lives here but belongs to the world cluster; only `apps/desktop/src/lib/modules/weather.svelte.ts` calls it.

Events listened (emitted from Rust):

- `toggle` (`apps/desktop/src/lib/platform/window.ts:51`; emitted by `apps/desktop/src-tauri/src/controls.rs:25`) with `{ keyboard }`.
- `outside` (`apps/desktop/src/lib/platform/window.ts:66`; `apps/desktop/src-tauri/src/island.rs:327`), `desktop-typing` (`apps/desktop/src/lib/platform/window.ts:79`; `apps/desktop/src-tauri/src/island.rs:375`).
- `display-power` (`apps/desktop/src/lib/platform/window.ts:101-102`; `apps/desktop/src-tauri/src/island.rs:664`), `fullscreen` (`apps/desktop/src/lib/platform/window.ts:116-117`; `apps/desktop/src-tauri/src/island.rs:783`).

Helpers: `holdFocus(on)` (`apps/desktop/src/lib/platform/window.ts:44-47`), `onCursor` returns a cleanup that only clears `onmessage` (`apps/desktop/src/lib/platform/window.ts:96-98`).

## Connected to

- **owns:** the `fitWindow` ResizeObserver helper (`apps/desktop/src/lib/platform/window.ts:32-42`).
- **owned-by:** the island cluster; consumed by the shell and by settings pages.
- **joins:** every Rust card in this cluster: [island-window](island-window.md), [desktop-watchers](desktop-watchers.md), [cursor-follow](cursor-follow.md), [tray-and-hotkey](tray-and-hotkey.md); `world/location` (`locate`).
- **looks-like-but-is-not:** `apps/desktop/src/lib/platform/media.ts`, `apps/desktop/src/lib/platform/system.ts` and other platform wrappers, which cover other clusters.

## If you change this

- **Hits:** `window.ts` wrapper; the Rust function and its `lib.rs` handler entry (same name); event names on both sides; `apps/desktop/src/lib/island/Island.svelte` imports; `Settings.svelte` (`autostart`, `quitApp`); the tests that read the names.
- **Does not hit:** the Tauri capability file (app commands are not listed there).

## See

- Source: `apps/desktop/src/lib/platform/window.ts`
- Rules: `apps/desktop/AGENTS.md`
