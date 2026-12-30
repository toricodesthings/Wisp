---
type: object
cluster: ui
universe: live # live | leftover | ghost
status: verified
description: Skeleton, the loading block; each data component draws its own pending twin instead of text
cites: [apps/desktop/src/lib/ui/primitives/Skeleton.svelte, apps/desktop/src/lib/ui/Widget.svelte, apps/desktop/src/lib/ui/Anchor.svelte, apps/desktop/src/lib/ui/HomeAlcove.svelte, tools/oxlint-wisp.mjs, apps/desktop/src/lib/pages/Home.svelte, apps/desktop/src/lib/pages/Weather.svelte]
stamp: 65994a98df55
---

# Skeleton twin

`ui/primitives/Skeleton.svelte` is the grey shimmering block that stands in for data while it loads. The product rule is "a Skeleton twin, drawn by the component that draws the data, never Loading text".

## Why this shape

The loading state keeps the real layout's size, so nothing jumps when data lands. Each data component (`Widget`, `Anchor`, `HomeAlcove`) owns its own `pending` twin, so the skeleton shape matches the figure it replaces.

## Shape

- Props `w` (default `100%`), `h` (default `0.75em`), `r` (radius, default `--r-tile`). `apps/desktop/src/lib/ui/primitives/Skeleton.svelte:3-5`; px conversion `:7`.
- Renders an `aria-hidden` span with CSS variables `--w`, `--h`, `--r`. `apps/desktop/src/lib/ui/primitives/Skeleton.svelte:10`.
- The sweep is a `::before` gradient animated over 2 s. `apps/desktop/src/lib/ui/primitives/Skeleton.svelte:25-33`.
- Motion is removed under `prefers-reduced-motion` `:41-46` and under the calm flag `data-calm="true"` `:48-51`.
- Consumers that pass `pending`: `apps/desktop/src/lib/ui/Widget.svelte:31-33` and `:46-47`; `apps/desktop/src/lib/ui/Anchor.svelte:19`; `apps/desktop/src/lib/ui/HomeAlcove.svelte:46` (68 px round dial).
- Lint: `noLoadingCopy` in `tools/oxlint-wisp.mjs` (`:365-372`) fails loading copy such as "Loading…" in templates.

## Connected to

- **owns:** the shimmer and its reduced-motion and calm off-switches.
- **owned-by:** nothing; leaf primitive.
- **joins:** [home tiles](home-tiles.md) (`Widget`, `Anchor`, `HomeAlcove`), and pages that set `pending` (`apps/desktop/src/lib/pages/Home.svelte:187`, `:272`; `apps/desktop/src/lib/pages/Weather.svelte:91-100`; `pages/Settings.svelte` imports it).
- **looks-like-but-is-not:** a `Glide` or `Mark` (a moving indicator), and the `Button` `disabled` state.

## If you change this

- **Hits:** every `pending` prop in `Widget`, `Anchor`, `HomeAlcove` and their call sites (3 `Widget`, 1 `Anchor`, 1 `HomeAlcove`); the 15 files importing `Skeleton`; the lint rule `noLoadingCopy`.
- **Does not hit:** the data components' figure and label props, which only change when `pending` is false.

## See

- Source: `apps/desktop/src/lib/ui/primitives/Skeleton.svelte`
- Rules: `apps/desktop/AGENTS.md` (UI pieces section)
