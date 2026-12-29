---
type: object
cluster: ui
universe: live # live | leftover | ghost
status: verified
description: Segmented, the shared radio-group control for a choice between options (labels, swatches, dots)
cites: [apps/desktop/src/lib/ui/primitives/Segmented.svelte, apps/desktop/src/lib/ui/primitives/glide.svelte.ts, apps/desktop/src/lib/ui/primitives/Mark.svelte, apps/desktop/src/lib/ui/primitives/arrows.ts, apps/desktop/src/lib/pages/Settings.svelte, apps/desktop/src/lib/pages/Weather.svelte, tools/oxlint-wisp.mjs]
stamp: 8bdeebcb4691
---

# Segmented

`ui/primitives/Segmented.svelte` is the one control for "pick one of these": a `role="radiogroup"` with a sliding mark under the active item. Product word and file name match.

## Why this shape

Choices look and behave alike everywhere (Layout, Glass, Clock face, Settings sections). The repo lint rule rejects hand-rolled radio groups outside the primitive, so a new choice reuses this component instead of copying its markup.

## Shape

- Props: `items` (`id`, `label`, optional `icon`, `swatch`, `dot`, `running`, `hot`), `value`, `label` (aria), `size` `xs` | `sm` (default `sm`), `onchange`. `apps/desktop/src/lib/ui/primitives/Segmented.svelte:8-22`.
- Arrow keys step through items via `arrowStep` and move focus. `apps/desktop/src/lib/ui/primitives/Segmented.svelte:30-39`, `apps/desktop/src/lib/ui/primitives/arrows.ts:1-7`.
- Active mark: a `Glide` instance (`glide.svelte.ts`) drives the `Mark` span. `apps/desktop/src/lib/ui/primitives/Segmented.svelte:25-28`, `:43`.
- Items: a swatch replaces the label with a coloured dot, a `dot` is a small dot, otherwise icon plus label. `apps/desktop/src/lib/ui/primitives/Segmented.svelte:57-66`.
- Only the active item is in the tab order (`tabindex` `0`, others `-1`). `apps/desktop/src/lib/ui/primitives/Segmented.svelte:53`.
- A `hot` or `running` item that is not active gets an `<i class="run">` indicator, labelled "running" or "Running hot". `apps/desktop/src/lib/ui/primitives/Segmented.svelte:45`, `:67-71`.

## Connected to

- **owns:** [sliding mark](glide-mark.md) (`Mark` + `Glide`), keyboard stepping through `arrowStep`.
- **owned-by:** nothing; it is a leaf primitive.
- **joins:** `pages/Settings.svelte` (sections `:299-308`, layout `:487-495`, glass `:500-505`, clock face and time format `:513-528`, temperature `:537-542`); `pages/Weather.svelte` imports `Glide` directly.
- **looks-like-but-is-not:** [tabs](tabs.md) (the page nav, deliberately not Segmented per `apps/desktop/AGENTS.md`), and the `Button` variants (single actions, not a choice).

## If you change this

- **Hits:** every `<Segmented>` call site (10 files, mostly Settings and feature panels); the `item` shape consumed by `Settings.svelte` `LAYOUTS`, `GLASS_MODES`, `CLOCK_FACES`; the glide tests `tests/integration/lib/ui/primitives/glide.test.ts`; the lint rule `switcher` and `primitives` in `tools/oxlint-wisp.mjs` (it allows `role="group"`/`radiogroup` only in primitives and listed files).
- **Does not hit:** `Tabs`, which has its own glide and `more` slot.

## See

- Source: `apps/desktop/src/lib/ui/primitives/Segmented.svelte`
- Rules: `apps/desktop/AGENTS.md` (UI pieces section)
