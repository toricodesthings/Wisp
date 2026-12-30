---
type: process
status: verified
description: Hover peeks the rest pill; a click opens the island; an outside click or Escape closes it
consumes: [../objects/island/island-state-machine.md, ../objects/island/island-window.md, ../objects/island/peek-preview.md, ../objects/island/desktop-watchers.md]
produces: [../objects/island/island-shell.md, ../objects/island/morph-springs.md, ../objects/island/page-warm-loading.md]
cites: [apps/desktop/src/lib/island/Island.svelte, apps/desktop/src/lib/island/state.ts, apps/desktop/src-tauri/src/island.rs, apps/desktop/src/lib/platform/window.ts, apps/desktop/tests/unit/lib/island/state.test.ts]
stamp: 9b44f7355b79
---

# Island open and close

Pointer movement or a click moves the island from Rest through Peek into Open, and an outside click, Escape or the Wisp anchor moves it back to Rest.

## Input → Movement → Output

The pointer enters the glass and a short timer dispatches `hover`, which moves Rest to Peek and grows the pill. A click on the glass dispatches `toggle` on pointerdown, which grows the island to the open size, preloads the page and starts the outside-click watcher. Closing returns the state to Rest, folds the glass and releases focus.

## Why this shape

Opening on pointerdown avoids missed clicks while the glass is still growing (`apps/desktop/src/lib/island/Island.svelte:723`). The close keeps the open shell mounted until the fold settles, so Close does not stall the first frame (`apps/desktop/src/lib/island/Island.svelte:654-657`).

## Steps

1. Pointer enters the glass: `onEnterRest` starts a 120 ms timer (`apps/desktop/src/lib/island/Island.svelte:714-719`, delay `:134`).
2. Timer fires `dispatch("hover")`; `next` returns `peek` from rest (`apps/desktop/src/lib/island/Island.svelte:644-648`, `apps/desktop/src/lib/island/state.ts:7-8`). `target` becomes `wingsSize(peekWing)` (`apps/desktop/src/lib/island/Island.svelte:504-505`) and Peek mounts (`:913-914`).
3. Pointer down on the glass: `onGlassPointerDown` calls `handleToggle(false)` (`apps/desktop/src/lib/island/Island.svelte:724-731`).
4. `dispatch("toggle")` moves to open (`apps/desktop/src/lib/island/state.ts:15-15`). `target` becomes the open width (`openWidth(layout, page)`) and height `max(NOTCH.height, openContentHeight)` (`apps/desktop/src/lib/island/Island.svelte:508-512`). The open shell mounts (`:920-981`) and `preloadPage(page)` runs (`:671`).
5. The `syncWatchOutside` attachment calls `watchOutside(true)` (`apps/desktop/src/lib/island/Island.svelte:697-699`, attach `:862`), which starts the mouse hook (`apps/desktop/src-tauri/src/island.rs:307-328`).
6. An outside click makes Rust emit `outside` (`apps/desktop/src-tauri/src/island.rs:327`); `onOutside` dispatches `close` (`apps/desktop/src/lib/island/Island.svelte:700-705`).
7. `dispatch` for open to non-open sets `closingOpen`, keeps the shell for `CLOSE_UNMOUNT_FALLBACK_MS` (450 ms, `apps/desktop/src/lib/island/Island.svelte:138`, `:655-657`), calls `holdFocus(false)` (`:658`), and runs `leaveSettings` if on settings (`:662`).
8. The `transitionend` on the glass clears `closingOpen` once the glass is within 2 px of the target (`apps/desktop/src/lib/island/Island.svelte:762-772`).

## If you change this

- **Hits:** `Island.svelte` `dispatch`, handlers and attachments; `state.ts` `next`; `island.rs` `watch_outside` and hook threads; `apps/desktop/tests/unit/lib/island/state.test.ts`.
- **Does not hit:** page content inside the open shell; the window placement code.

## See

- Objects: [island-shell](../objects/island/island-shell.md), [island-state-machine](../objects/island/island-state-machine.md), [desktop-watchers](../objects/island/desktop-watchers.md), [morph-springs](../objects/island/morph-springs.md), [page-warm-loading](../objects/island/page-warm-loading.md)
- Source: `apps/desktop/src/lib/island/Island.svelte`
