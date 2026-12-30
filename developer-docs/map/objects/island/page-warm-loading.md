---
type: object
cluster: island
universe: live # live | leftover | ghost
status: verified
description: Lazy page chunks for the open island, preloaded on hover and at first idle
cites: [apps/desktop/src/lib/island/Island.svelte, apps/desktop/src/lib/island/warm.ts, apps/desktop/src/lib/island/Shelf.svelte, apps/desktop/src/lib/ui/Tabs.svelte, apps/desktop/src/lib/island/state.ts]
stamp: c59dcb32dc5e
---

# Page warm and loading

Each page is its own lazy chunk. The shell loads one on demand, and warms Home and the display fonts right after the Rest pill paints, so the first open unfolds without a swap.

## Why this shape

A cold start should only evaluate the Rest shell (`apps/desktop/src/lib/island/Island.svelte:72`). Hovering a tab is the earliest reliable signal that the user wants that page, so it preloads; the page switch waits for the chunk only if it is not already in memory.

## Shape

- `LOADERS` maps page ids to dynamic imports for Home, Clock, Weather, Music, Finance, System, Notes, Settings and Customize (`apps/desktop/src/lib/island/Island.svelte:72-83`).
- `preloadPage(id)` (`apps/desktop/src/lib/island/Island.svelte:89-105`) returns `undefined` when the page is in memory, so callers switch in the same frame; `settings` also preloads `customize` (`:90`). Failed chunks are logged and removed from `loading` (`:98-101`).
- `show(next)` (`apps/desktop/src/lib/island/Island.svelte:127-132`) sets `page` after the chunk resolves, unless a newer `show` superseded it (`showSeq`).
- `warmFirstOpen` (`apps/desktop/src/lib/island/Island.svelte:109-119`) runs in `requestIdleCallback` with a 150 ms timeout and loads Home plus the Outfit and Sora font faces.
- Hover warm: `warmKey` context (`apps/desktop/src/lib/island/warm.ts:3`) is set by the shell (`apps/desktop/src/lib/island/Island.svelte:107`); `Shelf` reads it (`apps/desktop/src/lib/island/Shelf.svelte:55`) and `Tabs` calls it on enter, except for More (`apps/desktop/src/lib/ui/Tabs.svelte:57-59`).
- On open, the current page is preloaded again (`apps/desktop/src/lib/island/Island.svelte:671`).

## Connected to

- **owns:** nothing.
- **owned-by:** [island-shell](island-shell.md).
- **joins:** [island-shelf](island-shelf.md) (context and `Tabs`), [morph-springs](morph-springs.md) (the open unfold waits for the page to measure).
- **looks-like-but-is-not:** not a router: a hand-kept map of chunk loaders with one in-flight promise per page.

## If you change this

- **Hits:** `LOADERS` in `Island.svelte`, the page branches in the open shell, the `Page` type in `state.ts`, `warm.ts` contract, `Tabs.svelte` `onwarm`.
- **Does not hit:** the page components themselves.

## See

- Source: `apps/desktop/src/lib/island/Island.svelte`
- Rules: `apps/desktop/AGENTS.md`
