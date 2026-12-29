---
type: object
cluster: island
universe: live # live | leftover | ghost
status: verified
description: Windows low-level hooks that report outside clicks (while Open) and external typing (no key data)
cites: [apps/desktop/src-tauri/src/island.rs, apps/desktop/src/lib/platform/window.ts, apps/desktop/src/lib/island/Island.svelte, apps/desktop/src-tauri/tests/island.rs]
stamp: 4fe4c43be615
---

# Desktop watchers

Two Windows low-level hooks let the island react to the desktop without taking focus: a mouse hook that closes Open on an outside click, and a keyboard hook that tells the eyes someone is typing elsewhere. Neither reads or stores which key was pressed.

## Why this shape

Wisp is non-activating, so it cannot see outside input through normal events. The hooks exist only while they are needed: outside clicks only while Open, typing only while the expressions setting is on.

## Shape

- Outside (Open only): `watch_outside(on)` (`apps/desktop/src-tauri/src/island.rs:307-328`) puts a `WH_MOUSE_LL` hook on its own thread (`toggle_ll_hook`, `run_ll_hook` `:286-304`). `on_mouse` posts the point through a `sync_channel(1)` (`:338-352`). A second thread checks `GetWindowRect` and emits `outside` when the point is outside the window (`:318-332`, `is_outside` at `:55-58`).
- Off-Windows: `watch_outside` does nothing (`apps/desktop/src-tauri/src/island.rs:308-309`).
- UI: `watchOutside` in `apps/desktop/src/lib/platform/window.ts:57-62`; `onOutside` in `apps/desktop/src/lib/platform/window.ts:64-68`. The shell turns it on from `isOpen` (`apps/desktop/src/lib/island/Island.svelte:686-688`, attach at `:853`) and on outside it dispatches `close` and stamps `closedOutsideAt` (`apps/desktop/src/lib/island/Island.svelte:689-694`).
- Typing: `watch_typing(on)` (`apps/desktop/src-tauri/src/island.rs:353-382`) puts a `WH_KEYBOARD_LL` hook on its own thread through the same `toggle_ll_hook`. `on_key` ignores modifier-held keys (`GetAsyncKeyState`, `:402-407`) and forwards only text-entry virtual keys (`is_typing_key`, `apps/desktop/src-tauri/src/island.rs:76-90`) as a unit signal. The emitter throttles to 400 ms and skips when Wisp is foreground (`apps/desktop/src-tauri/src/island.rs:368-375`) and emits `desktop-typing`.
- UI: `watchTyping`/`onDesktopTyping` in `apps/desktop/src/lib/platform/window.ts:70-81`; the shell enables it from `settings.expressions` (`apps/desktop/src/lib/island/Island.svelte:237-239`) and sets `desktopTyping` until `DESKTOP_TYPING_HOLD_MS` passes (`apps/desktop/src/lib/island/Island.svelte:345-350`).

## Connected to

- **owns:** the hook threads it starts.
- **owned-by:** [window-bridge](window-bridge.md) (JS side), [island-window](island-window.md) (Rust state).
- **joins:** [island-shell](island-shell.md) (close on outside), `mascot/wisp` (typing expression via `desktopTyping`), [tray-and-hotkey](tray-and-hotkey.md) (grace after outside close).
- **looks-like-but-is-not:** the global hotkey (`controls.rs`), which is a registered shortcut, not a hook.

## If you change this

- **Hits:** `island.rs` hook functions and `is_typing_key`; `window.ts` wrappers and event names `outside`, `desktop-typing`; `Island.svelte` attach and handlers; `apps/desktop/src-tauri/tests/island.rs` (typing keys test).
- **Does not hit:** the settings UI that flips `expressions`.

## See

- Source: `apps/desktop/src-tauri/src/island.rs`
- Rules: `apps/desktop/src-tauri/AGENTS.md`
