---
type: object
cluster: island
universe: live # live | leftover | ghost
status: verified
description: Island.svelte, the one component that owns the island's state, pages, eyes and window sync
cites: [apps/desktop/src/lib/island/Island.svelte, apps/desktop/src/lib/island/Live.svelte, apps/desktop/src/lib/island/Peek.svelte, apps/desktop/src/lib/island/notch.ts, apps/desktop/src/lib/island/state.ts, apps/desktop/src/App.svelte, apps/desktop/tests/unit/lib/island/state.test.ts, apps/desktop/tests/unit/lib/island/notch.test.ts, apps/desktop/tests/integration/lib/island/notch.test.ts, apps/desktop/src-tauri/src/island.rs]
stamp: 19c1f0ea0e1f
---

# Island shell

`Island.svelte` is the single root of the Wisp UI: it holds the island state (`rest`, `peek`, `glance`, `open`), draws the one persistent Wisp anchor, mounts Live, Peek or the glance line, and lazily mounts the open page inside the open shell.

## Why this shape

One component owns every transition so the morph, the window fit and the page swap stay in one flush. Pages are not routed; they are swapped inside `open-shell` (`apps/desktop/src/lib/island/Island.svelte:916-973`). The island is one persistent DOM element, so the spring morph never remounts the mascot.

## Shape

- Root: `<main>` with `{@attach}` hooks for `fitWindow`, `syncStage`, `syncFollow`, `syncWatchOutside`, `warmFirstOpen` and others (`apps/desktop/src/lib/island/Island.svelte:846-863`).
- State: `islandState` (`apps/desktop/src/lib/island/Island.svelte:155`), `page` (`:156`), `customizing` (`:160`).
- Target size: `target` derived from state, `NOTCH`/`wingsSize`/`glanceSize`/`openWidth` (`apps/desktop/src/lib/island/Island.svelte:505-519`). Hover delay 120 ms (`:131`).
- Transitions: `dispatch(event)` runs `next` from [state machine](island-state-machine.md) and handles open/close side effects (`apps/desktop/src/lib/island/Island.svelte:639-675`).
- Hover: `onEnterRest` starts the hover timer (`:708-713`); leaving a peek dispatches `leave` (`:736-739`).
- Click: `onGlassPointerDown` opens on pointerdown (`:718-725`); the Wisp anchor `onWispClick` goes home or toggles (`:727-734`).
- Keyboard while open: Escape closes or leaves settings; digit keys jump to pages (`:836-841`).
- Eyes: a single `Wisp` instance (`:891-903`) fed `emotion`, `tint`, `face`, `follow`, `dozed`, `paused`. Its look is driven from `onCursor` (`:342-347`).
- Pages: `LOADERS` lazy map (`:70-80`) and the page branches (`:923-973`); see [page-warm-loading](page-warm-loading.md).

## Connected to

- **owns:** [live-pill](live-pill.md) (`Live`), [peek-preview](peek-preview.md) (`Peek`), [morph-springs](morph-springs.md) (the held size and transitions).
- **owned-by:** `apps/desktop/src/App.svelte:10` renders it as the app root.
- **joins:** [window-bridge](window-bridge.md) (`fitSize`, `holdFocus`, `onToggle`, `onOutside`, `onCursor`), [desktop-watchers](desktop-watchers.md), [cursor-follow](cursor-follow.md), [tray-and-hotkey](tray-and-hotkey.md) (through `onToggle`), `mascot/wisp` (eyes), `music/media` and `world/weather` (peek and live data).
- **looks-like-but-is-not:** [island-shelf](island-shelf.md), the page chrome drawn inside the open shell. The shell only switches pages.

## If you change this

- **Hits:** `apps/desktop/src/lib/island/Island.svelte`; [state machine](island-state-machine.md) transitions; `apps/desktop/tests/unit/lib/island/state.test.ts`; `apps/desktop/tests/unit/lib/island/notch.test.ts` (mascot fit); the window fit flow.
- **Does not hit:** `apps/desktop/src-tauri/src/island.rs` (window geometry is Rust's, not the shell's).

## See

- Source: `apps/desktop/src/lib/island/Island.svelte`
- Rules: `apps/desktop/AGENTS.md`
