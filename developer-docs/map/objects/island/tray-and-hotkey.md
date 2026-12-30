---
type: object
cluster: island
universe: live # live | leftover | ghost
status: verified
description: Tray icon, the Ctrl+Alt+Space hotkey, autostart and quit: every path that toggles the island
cites: [apps/desktop/src-tauri/src/controls.rs, apps/desktop/src-tauri/src/lib.rs, apps/desktop/src/lib/platform/window.ts, apps/desktop/src/lib/island/Island.svelte, apps/desktop/src-tauri/tests/controls.rs]
stamp: 4a01a73fab1f
---

# Tray and hotkey

The non-pointer ways to open Wisp: a global hotkey, a tray icon and its menu, plus the `autostart` and `quit` commands. All of them emit one `toggle` event to the main window.

## Why this shape

Rust only emits an event and never touches the glass, so the shell decides what a toggle means. The payload `keyboard: true` tells the shell to move focus into the island.

## Shape

- `HOTKEY = "Ctrl+Alt+Space"` and `TOGGLE = "toggle"` (`apps/desktop/src-tauri/src/controls.rs:8-9`).
- `toggle(app)` emits `toggle` with `{ keyboard: true }` to window `main` (`apps/desktop/src-tauri/src/controls.rs:18-26`), after waking a suspended page.
- `hotkey(app)` registers the shortcut on press (`apps/desktop/src-tauri/src/controls.rs:57-67`). If another app owns it, it logs a warning and carries on; the tray still works.
- `tray(app)` (`apps/desktop/src-tauri/src/controls.rs:83-117`): menu items "Open Wisp" (accelerator = HOTKEY, `:84`), "Start with Windows" (`:86`), "Quit Wisp" (`:88`). Left-click release on the icon toggles (`:102-111`).
- `autostart(enabled?)` command (`apps/desktop/src-tauri/src/controls.rs:41-47`) and `quit` command (`apps/desktop/src-tauri/src/controls.rs:49-55`; waits up to 1 s for notes to go idle).
- First run enables autostart once, never in debug builds (`apps/desktop/src-tauri/src/controls.rs:69-81`).
- Handlers and setup order: `apps/desktop/src-tauri/src/lib.rs:153-154` (commands), `apps/desktop/src-tauri/src/lib.rs:224-226` (tray, hotkey, first-run).
- JS side: `onToggle` (`apps/desktop/src/lib/platform/window.ts:49-55`); `apps/desktop/src/lib/island/Island.svelte:701-706` ignores a toggle within `OUTSIDE_GRACE_MS` (400 ms, `apps/desktop/src/lib/island/Island.svelte:132`) of an outside close while at rest, so a tray click cannot reopen the island it just closed.
- Test: `apps/desktop/src-tauri/tests/controls.rs:6-7` (HOTKEY parses).

## Connected to

- **owns:** the tray icon and menu, the hotkey registration.
- **owned-by:** `apps/desktop/src-tauri/src/lib.rs` (plugin init and setup).
- **joins:** [island-shell](island-shell.md) (`handleToggle`), [window-bridge](window-bridge.md) (`onToggle`, `autostart`, `quitApp`), [desktop-watchers](desktop-watchers.md) (outside grace).
- **looks-like-but-is-not:** the `pointerdown` glass click (`apps/desktop/src/lib/island/Island.svelte:718-725`), which opens without keyboard focus.

## If you change this

- **Hits:** `controls.rs` constants and handlers; `lib.rs` handler and setup lists; `onToggle` in `window.ts`; `Island.svelte` `onToggle` and grace; `apps/desktop/src-tauri/tests/controls.rs`; the Settings UI that calls `autostart`/`quitApp`.
- **Does not hit:** `island.rs` window placement.

## See

- Source: `apps/desktop/src-tauri/src/controls.rs`
- Rules: `apps/desktop/src-tauri/AGENTS.md`
