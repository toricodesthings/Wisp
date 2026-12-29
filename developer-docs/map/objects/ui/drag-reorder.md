---
type: object
cluster: ui
universe: live # live | leftover | ghost
status: verified
description: Pointer drag-reorder helpers and the keyboard arrow steps for lists, grids and segments
cites: [apps/desktop/src/lib/ui/primitives/reorder.ts, apps/desktop/src/lib/ui/primitives/arrows.ts, apps/desktop/src/lib/ui/notes/NoteBoard.svelte, apps/desktop/src/lib/ui/notes/NoteShelf.svelte, apps/desktop/src/lib/ui/notes/noteCollection.ts, apps/desktop/src/lib/pages/Settings.svelte, apps/desktop/src/lib/ui/primitives/Segmented.svelte, apps/desktop/tests/unit/lib/modules/notes.test.ts, apps/desktop/src/lib/mascot/TintPicker.svelte, apps/desktop/src/lib/ui/notes/FormatBar.svelte]
stamp: 338bad351f8c
---

# Drag reorder and arrow steps

`ui/primitives/reorder.ts` holds the pure pointer drag-to-reorder helpers (`nearestSlot`, `measureChildren`, `startReorderDrag`) and `gridArrowDelta`; `ui/primitives/arrows.ts` holds `arrowStep` for one-dimensional arrow focus. Notes uses drag reorder; Settings uses up and down buttons instead.

## Why this shape

Drag is an enhancement; the same order must be reachable by keyboard. So drag works by finding the nearest slot by distance to child centres, and the keyboard path is `arrowStep` or the grid delta, never drag alone.

## Shape

- `nearestSlot(point, rects, current)` picks the child whose centre is closest. `apps/desktop/src/lib/ui/primitives/reorder.ts:3-12`.
- `measureChildren(container)` reads `getBoundingClientRect` of each child. `apps/desktop/src/lib/ui/primitives/reorder.ts:14-19`.
- `startReorderDrag({event, container, startIndex, threshold, onDrag, onDrop, onEnd})`: left button only, ignores presses on a `button` (`:33`), moves past a 6 px threshold before becoming active, calls `onDrop(from, to)` only on a changed slot, and tears down on pointerup or pointercancel. `apps/desktop/src/lib/ui/primitives/reorder.ts:21-58`.
- `gridArrowDelta(key, cols)`: up and down move by `cols`, left and right by 1 only when `cols > 1`. `apps/desktop/src/lib/ui/primitives/reorder.ts:60-66`.
- `arrowStep(e, ids, current)` wraps around, calls `preventDefault`, and returns the next id or `null`. `apps/desktop/src/lib/ui/primitives/arrows.ts:1-7`.
- Callers: `apps/desktop/src/lib/ui/notes/NoteBoard.svelte:6`, `:44` and `apps/desktop/src/lib/ui/notes/NoteShelf.svelte:6`, `:51` (drag); `apps/desktop/src/lib/ui/notes/noteCollection.ts:3`, `:61` (grid arrows); `apps/desktop/src/lib/ui/primitives/Segmented.svelte:4`, `:31` (arrowStep); `apps/desktop/src/lib/ui/notes/FormatBar.svelte:6`, `:136` and `apps/desktop/src/lib/mascot/TintPicker.svelte:2`, `:19` (arrowStep).

## Connected to

- **owns:** the drag maths and the arrow step.
- **owned-by:** none.
- **joins:** [segmented](segmented.md) (arrowStep); the notes cluster (`ui/notes/*`, outside this card) for drag and grid keys.
- **looks-like-but-is-not:** `modules/order.ts` `move`, which reorders an array by index (Settings page order); the drag helpers do not change data, they report from/to.

## If you change this

- **Hits:** `NoteBoard.svelte` and `NoteShelf.svelte` drop handlers; `noteCollection.ts` grid keys; `Segmented`, `FormatBar` and `TintPicker` arrow keys; any test of these helpers (no test imports `reorder.ts` or `arrows.ts`; `apps/desktop/tests/unit/lib/modules/notes.test.ts:72` tests a different `reorder` in the notes module, so a change here is untested: add one).
- **Does not hit:** Settings page order, which uses `modules/order.ts` `move` and up and down buttons.

## See

- Source: `apps/desktop/src/lib/ui/primitives/reorder.ts`, `apps/desktop/src/lib/ui/primitives/arrows.ts`
- Rules: `apps/desktop/AGENTS.md` (UI pieces section)
