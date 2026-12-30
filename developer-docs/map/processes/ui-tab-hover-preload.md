---
type: process
status: verified
description: Hovering or focusing a page tab warms that page's lazy chunk so the click shows it at once
consumes: [../objects/ui/tabs.md]
produces: [../objects/ui/tabs.md, ../objects/ui/settings-page.md, ../objects/ui/customize-page.md]
cites: [apps/desktop/src/lib/ui/Tabs.svelte, apps/desktop/src/lib/island/Shelf.svelte, apps/desktop/src/lib/island/Island.svelte, apps/desktop/src/lib/island/warm.ts]
stamp: 50420a823b69
---

# Tab hover preload

Pointer entry or focus on a page tab calls a context function that loads that page's chunk, so the later click swaps in a page that is already in memory.

## Input → Movement → Output

A pointer enters or a tab gets focus; `Tabs` calls `onwarm(id)`, which `Shelf` received from context and passes down; the island's `preloadPage` starts the lazy `import()` once and caches the module. The output is the page's module held in the `pages` map, so the next click renders without a loading gap.

## Why this shape

The island's pages are lazy chunks, and a cold chunk would flash on the first click. Warming on hover costs one import per page, deduplicated by a `loading` map, and a fallback warm of Home and the fonts runs on idle at first paint.

## Steps

1. `Tabs` `enter` sets `hovered` and calls `onwarm?.(id)` for real pages, not `more` (`apps/desktop/src/lib/ui/Tabs.svelte:57-60`). Focus goes through the same path (`:82`).
2. `Shelf` reads the context with `getContext(warmKey)` (`apps/desktop/src/lib/island/Shelf.svelte:55`) and passes it on (`:104`, `:112`).
3. `Island` sets the context to `preloadPage` (`apps/desktop/src/lib/island/Island.svelte:107`).
4. `preloadPage` warms Customize whenever Settings is warmed (`apps/desktop/src/lib/island/Island.svelte:90`), returns early if the page is already loaded (`:91`), and reuses an in-flight promise from `loading` (`:92-103`).
5. The first-open warm loads Home and two fonts on idle (`apps/desktop/src/lib/island/Island.svelte:109-119`).

## If you change this

- **Hits:** `Tabs.svelte` `enter` and the `onwarm` prop; `Shelf.svelte` context read; `Island.svelte` `preloadPage`, `LOADERS` and `warmKey`; `island/warm.ts`.
- **Does not hit:** the tab's visual glide, which is `Glide` and runs separately.

## See

- Objects: [tabs](../objects/ui/tabs.md), [settings page](../objects/ui/settings-page.md), [customize page](../objects/ui/customize-page.md)
- Source: `apps/desktop/src/lib/island/Island.svelte`
