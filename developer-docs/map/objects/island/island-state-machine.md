---
type: object
cluster: island
universe: live # live | leftover | ghost
status: verified
description: Pure island transitions (rest, peek, glance, open) and the nav helpers that feed the open shell
cites: [apps/desktop/src/lib/island/state.ts, apps/desktop/tests/unit/lib/island/state.test.ts, apps/desktop/src/lib/island/Island.svelte, apps/desktop/src/lib/island/Shelf.svelte, apps/desktop/src/lib/pages/Settings.svelte]
stamp: 234e6be8697a
---

# Island state machine

A pure reducer for the four island states, plus pure helpers for which modules appear and how the nav splits into bar and More.

## Why this shape

The reducer is a plain function so `tests/unit/lib/island/state.test.ts` can pin every legal move. The shell (`Island.svelte`) does the side effects; the reducer only says where the island goes.

## Shape

- `Island` = `"rest" | "peek" | "glance" | "open"`; `IslandEvent` = `hover | leave | toggle | glance | glanceEnd | close` (`apps/desktop/src/lib/island/state.ts:3-4`).
- `next(state, event)` (`apps/desktop/src/lib/island/state.ts:13-18`): `hover` only leaves rest; `leave` only leaves peek; `toggle` opens from anything but open; `glance` and `glanceEnd` only move rest <-> glance; `close` always returns to rest (`:14-14`).
- `wispAction` (`apps/desktop/src/lib/island/state.ts:57-59`): from open on a non-home page the Wisp click goes home, otherwise it toggles.
- `shownModules` (`apps/desktop/src/lib/island/state.ts:36-46`): drops off-pages, weather without a location, and non-clock pages in vertical layout.
- `splitNav` (`apps/desktop/src/lib/island/state.ts:48-51`): all on the bar until it overflows, then the last slot becomes More.
- `keyPages` (`apps/desktop/src/lib/island/state.ts:53-55`): Home plus shown modules, the digit-key order.
- `needsSecond` (`apps/desktop/src/lib/island/state.ts:20-25`): only live seconds readouts need a one-second clock.
- Tests: `apps/desktop/tests/unit/lib/island/state.test.ts:14-45` (transitions), `:49` (shownModules), `:75` (splitNav), `:91` (keyPages and wispAction).

## Connected to

- **owns:** nothing.
- **owned-by:** [island-shell](island-shell.md) calls `next` in `dispatch`.
- **joins:** [island-shelf](island-shelf.md) (`splitNav`, `shownModules`), [morph-springs](morph-springs.md) (state drives target size).
- **looks-like-but-is-not:** `notch.ts` sizes (`NOTCH`, `wingsSize`, ...), a separate layer from these states.

## If you change this

- **Hits:** `state.ts`; `apps/desktop/tests/unit/lib/island/state.test.ts`; `apps/desktop/src/lib/island/Island.svelte` `dispatch`; `apps/desktop/src/lib/island/Shelf.svelte` nav; `apps/desktop/src/lib/pages/Settings.svelte` (uses `splitNav`, `shownModules`).
- **Does not hit:** `notch.ts` sizes.

## See

- Source: `apps/desktop/src/lib/island/state.ts`
- Rules: `apps/desktop/AGENTS.md`
