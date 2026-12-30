---
type: object
cluster: ui
universe: live # live | leftover | ghost
status: verified
description: HoverPlate and Plate, the hover highlight that fades in under one item and slides between siblings
cites: [apps/desktop/src/lib/ui/primitives/hover.svelte.ts, apps/desktop/src/lib/ui/primitives/Plate.svelte, apps/desktop/src/lib/pages/Music.svelte, apps/desktop/src/lib/pages/Weather.svelte, apps/desktop/src/app.css]
stamp: d3904fe352ce
---

# Hover plate (HoverPlate + Plate)

`HoverPlate` (`ui/primitives/hover.svelte.ts`) is the state for one hover highlight per group; `Plate` (`ui/primitives/Plate.svelte`) is the span that draws it. It is the non-selection cousin of the [sliding mark](glide-mark.md).

## Why this shape

One plate per group means the highlight glides from one card or row to the next instead of blinking on each. The first entry fades in; later entries slide. Feature code uses it instead of hand-writing hover backgrounds.

## Shape

- `HoverPlate` holds `plate` (x, y, w, h), `show` and `glide`. `apps/desktop/src/lib/ui/primitives/hover.svelte.ts:3-6`.
- `enter(e)` takes the rect from `offsetLeft/Top/Width/Height` of `e.currentTarget`; on a fresh entry it sets `glide` on the next frame, so the first show only fades. `apps/desktop/src/lib/ui/primitives/hover.svelte.ts:8-16`.
- `leave()` hides the plate and clears `glide`. `apps/desktop/src/lib/ui/primitives/hover.svelte.ts:18-21`.
- `Plate` is absolutely positioned, `translate`d to the rect, background `--row-hover`, radius `--r-card` by default. `apps/desktop/src/lib/ui/primitives/Plate.svelte:7-13`, styles `:16-26`.
- Glide transition 200 ms on `--ease-fold` `apps/desktop/src/lib/ui/primitives/Plate.svelte:28-34`; reduced motion `:40-45`; calm `:47-50`.
- Instances: `apps/desktop/src/lib/pages/Music.svelte:242-244` (card, row, resume), `apps/desktop/src/lib/pages/Weather.svelte:50`.

## Connected to

- **owns:** the hover rect and fade-then-slide rule.
- **owned-by:** the page that owns the group (Music, Weather).
- **joins:** none across a boundary.
- **looks-like-but-is-not:** [sliding mark](glide-mark.md), which marks the *selected* item. Feature code that needs a hover background uses the `row` utility in `app.css` for single rows.

## If you change this

- **Hits:** the 2 pages and their `enter`/`leave` wiring; `--row-hover` token in `app.css`; the `plate-radius` override set by callers.
- **Does not hit:** `Glide`, `Mark`, `Segmented`.

## See

- Source: `apps/desktop/src/lib/ui/primitives/hover.svelte.ts`, `apps/desktop/src/lib/ui/primitives/Plate.svelte`
- Rules: `apps/desktop/AGENTS.md` (UI pieces section)
