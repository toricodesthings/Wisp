---
type: object
cluster: ui
universe: live # live | leftover | ghost
status: verified
description: The shared Button primitive: control, lit and ghost variants, chip/sm/md/lg or round sizes
cites: [apps/desktop/src/lib/ui/primitives/Button.svelte, apps/desktop/src/lib/pages/Settings.svelte, apps/desktop/src/lib/pages/Customize.svelte, apps/desktop/src/lib/pages/Home.svelte, tools/oxlint-wisp.mjs]
stamp: a520bc427497
---

# Button

The one button: `ui/primitives/Button.svelte`, a styled `<button>` with a variant, a size and a `pressed` state. Product word and file name are the same.

## Why this shape

Every filled or ghost button is drawn by one component, so feature code places a button but never restyles its fill or hover. Icon-only buttons get the same treatment as text buttons, which is what the repo rule on one control size per layout depends on (`apps/desktop/AGENTS.md`).

## Shape

- Props: `variant` `control` | `lit` | `ghost` (default `control`), `size` `chip` | `sm` | `md` | `lg` or a number, `selected`, `pressed`. `apps/desktop/src/lib/ui/primitives/Button.svelte:11-19`, defaults `:14-24`.
- A numeric `size` makes a round button: class `round` plus inline `width`/`height` in px. `apps/desktop/src/lib/ui/primitives/Button.svelte:40`.
- `pressed` sets `aria-pressed` and the `pressed` class; without it, a passed `aria-pressed` is kept. `apps/desktop/src/lib/ui/primitives/Button.svelte:30`.
- Looks: `.control` `:81`, `.lit` (accent gradient) `:87`, `.ghost` `:102`, sizes `.chip` `:171`, `.sm`/`.md`/`.lg` `:178-203`.
- Motion: colour and shadow transitions use `--ease-fold` `:60-65`.
- Lint: an icon-only `<Button>` without `aria-label` fails `tools/oxlint-wisp.mjs` (`iconLabel`, `:244-258`).

## Connected to

- **owns:** the variant and size styles, nothing else.
- **owned-by:** [segmented](segmented.md) draws its own items, not this; [tabs](tabs.md) is not a button group.
- **joins:** `pages/Settings.svelte` (Done `:291`, move up/down `:361-376`, Undo `:388`), `pages/Customize.svelte` (Back `:49`), `pages/Home.svelte`.
- **looks-like-but-is-not:** the `TextButton` (inline text action) and `HitArea` (invisible full-surface button) primitives beside it; [segmented](segmented.md) (a choice between options, a radio group) and `ui/icons.ts` (glyph, not a control).

## If you change this

- **Hits:** every `<Button>` in the 25 files that import it (Settings, Customize, Home, Finance, Music and notes panels); the `lit` gradient is also the look of the Undo chip. The lint rule `iconLabel` and the `primitives` rule in `tools/oxlint-wisp.mjs` (`:260-275`, it reserves `control`, `lit`, `seg` class tokens).
- **Does not hit:** `Segmented` items, which have their own `.item` styles; a page-local `class` with Tailwind placement only.

## See

- Source: `apps/desktop/src/lib/ui/primitives/Button.svelte`
- Rules: `apps/desktop/AGENTS.md` (UI primitives and components)
