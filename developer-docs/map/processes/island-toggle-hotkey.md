---
type: process
status: verified
description: Ctrl+Alt+Space or a tray click emits toggle; the shell opens the island and holds keyboard focus
consumes: [../objects/island/tray-and-hotkey.md, ../objects/island/window-bridge.md]
produces: [../objects/island/island-shell.md, ../objects/island/island-window.md]
cites: [apps/desktop/src-tauri/src/controls.rs, apps/desktop/src-tauri/src/island.rs, apps/desktop/src/lib/platform/window.ts, apps/desktop/src/lib/island/Island.svelte, apps/desktop/src-tauri/tests/controls.rs]
stamp: 49edb9f2e0a8
---

# Island toggle from hotkey or tray

A keyboard or tray action emits one `toggle` event; the shell decides whether it opens or closes the island and, when opened from the keyboard, moves focus into the page.

## Input → Movement → Output

The hotkey press or tray left-click release (or the tray's "Open Wisp" item) calls `toggle` in Rust, which emits `toggle` with `keyboard: true` to the main window. The shell's `onToggle` handler, unless suppressed by the outside grace, runs `handleToggle(keyboard)`, which dispatches the toggle and, when opening from the keyboard, takes focus through `holdFocus(true)`.

## Why this shape

The keyboard flag is the only signal that focus should move. Pointer opens (glass pointerdown, Wisp click) do not take focus, so they cannot steal it from the window below (manifesto law 4).

## Steps

1. Hotkey press: `toggle(app)` emits `{ keyboard: true }` (`apps/desktop/src-tauri/src/controls.rs:18-26`, shortcut at `:57-62`). Tray: `"open"` menu item or left-click release (`apps/desktop/src-tauri/src/controls.rs:93-94`, `:102-111`).
2. JS listener: `onToggle` (`apps/desktop/src/lib/platform/window.ts:49-55`) forwards `Boolean(payload.keyboard)`.
3. Shell: `apps/desktop/src/lib/island/Island.svelte:701-706` drops the event when the island is at rest and an outside close happened within `OUTSIDE_GRACE_MS` (400 ms), so the tray click that caused the close cannot reopen it.
4. `handleToggle(keyboard)` (`apps/desktop/src/lib/island/Island.svelte:679-688`) clears the hover timer, dispatches `toggle`, and when opening with keyboard, calls `holdFocus(true)` then focuses the first `[data-page-tab]` after `tick()`.
5. `holdFocus(true)` invokes `focus` (`apps/desktop/src/lib/platform/window.ts:44-47`) → `island::focus` saves the foreground window, makes the window focusable and focuses it (`apps/desktop/src-tauri/src/island.rs:189-206`).
6. Closing with focus held releases it: `holdFocus(false)` (`apps/desktop/src/lib/island/Island.svelte:653`) → `focus` restores the saved foreground window and re-tops the island (`apps/desktop/src-tauri/src/island.rs:207-227`).

## If you change this

- **Hits:** `controls.rs` (`TOGGLE`, `HOTKEY`, `toggle`); `window.ts` `onToggle` and `holdFocus`; `Island.svelte` `handleToggle` and grace; `island.rs` `focus`; `apps/desktop/src-tauri/tests/controls.rs`.
- **Does not hit:** page content; `keep_on_top` polling.

## See

- Objects: [tray-and-hotkey](../objects/island/tray-and-hotkey.md), [window-bridge](../objects/island/window-bridge.md), [island-shell](../objects/island/island-shell.md), [island-window](../objects/island/island-window.md)
- Source: `apps/desktop/src-tauri/src/controls.rs`
