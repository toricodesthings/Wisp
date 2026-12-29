---
type: object
cluster: ui
universe: live # live | leftover | ghost
status: verified
description: The sliding active indicator (Glide class + Mark span) that remembers its rest across remounts
cites: [apps/desktop/src/lib/ui/primitives/glide.svelte.ts, apps/desktop/src/lib/ui/primitives/Mark.svelte, apps/desktop/src/lib/ui/primitives/Segmented.svelte, apps/desktop/src/lib/ui/Tabs.svelte, apps/desktop/src/lib/pages/Weather.svelte, apps/desktop/tests/integration/lib/ui/primitives/glide.test.ts]
stamp: dff1d6b1a46e
---

# Sliding mark (Glide + Mark)

`Glide` (`ui/primitives/glide.svelte.ts`) measures the active item and `Mark` (`ui/primitives/Mark.svelte`) draws the pill that slides to it. Together they are the moving highlight under [segmented](segmented.md) and [tabs](tabs.md).

## Why this shape

Pages remount their controls, so a new `Glide` starts where the last one rested and slides on from there, instead of flying in from zero. The motion uses the unfold spring, and the reduced-motion and calm flags turn it into a 1 ms jump.

## Shape

- `Glide<T>` holds `mark` (x, w) and `on`. `apps/desktop/src/lib/ui/primitives/glide.svelte.ts:6-11`.
- A module-level `resting` map keyed by a label remembers the last mark. `apps/desktop/src/lib/ui/primitives/glide.svelte.ts:3-4`; restored in the constructor `:13-21`.
- `measure()` reads `offsetLeft`/`offsetWidth` of the active item. `apps/desktop/src/lib/ui/primitives/glide.svelte.ts:23-29`.
- `attach` re-measures on container attach; `track(id)` registers each item, watches it with a `ResizeObserver` and sets `on` on the next frame. `apps/desktop/src/lib/ui/primitives/glide.svelte.ts:31`, `:33-43`.
- `Mark` renders only when `glide.mark` exists, with `translate` and `width` inline. `apps/desktop/src/lib/ui/primitives/Mark.svelte:7-14`.
- Transition uses `--ease-unfold` at 460 ms `apps/desktop/src/lib/ui/primitives/Mark.svelte:29-33`; reduced motion `:35-39`; calm `:41-43`.
- Test: `apps/desktop/tests/integration/lib/ui/primitives/glide.test.ts:18` ("glide settles after measuring"); it reads `glide.svelte.ts` as text and compiles it, so renaming the file breaks it.

## Connected to

- **owns:** the measuring and the resting memory.
- **owned-by:** [segmented](segmented.md) and [tabs](tabs.md) create a `Glide` each; `apps/desktop/src/lib/pages/Weather.svelte:17` imports `Glide` for its own control.
- **joins:** none across a boundary.
- **looks-like-but-is-not:** [hover plate](hover-plate.md), which is a hover highlight that moves under the pointer, not a selection.

## If you change this

- **Hits:** `Segmented.svelte` and `Tabs.svelte` (they pass `label`, `active`, and call `glide.attach`/`glide.track`); `tests/integration/lib/ui/primitives/glide.test.ts`; the `resting` memory key (`label` for Segmented, `"pages"` for Tabs) means changing a key resets its rest position.
- **Does not hit:** `HoverPlate`/`Plate`, which has its own state class.

## See

- Source: `apps/desktop/src/lib/ui/primitives/glide.svelte.ts`, `apps/desktop/src/lib/ui/primitives/Mark.svelte`
- Rules: `apps/desktop/AGENTS.md` (UI pieces section)
