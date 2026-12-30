---
type: object
cluster: island
universe: live # live | leftover | ghost
status: verified
description: Shelf.svelte, the page chrome inside the open island: nav tabs, Settings tab, and horizon wing alignment
cites: [apps/desktop/src/lib/island/Shelf.svelte, apps/desktop/src/lib/island/align.ts, apps/desktop/src/lib/island/modules.ts, apps/desktop/src/lib/ui/Tabs.svelte, apps/desktop/tests/unit/lib/island/align.test.ts, apps/desktop/tests/unit/lib/island/state.test.ts]
stamp: 465c51a7576c
---

# Island shelf

`Shelf` is the frame every open page draws inside: the left nav (module tabs with More), the right Settings tab, the wing layout around the Wisp anchor on horizon, and the baseline alignment of the wings.

## Why this shape

Every page wears the same chrome, so the nav and its overflow live in one component. Horizon wings are aligned by measured DOM, but the arithmetic is a pure function (`alignWings`) so it is testable.

## Shape

- Props: `layout`, `page`, `onnavigate`, optional `wide`, `compactBottom`, `stale` and snippets `left`, `right`, `anchor`, `under`, `body`, `bottom` (`apps/desktop/src/lib/island/Shelf.svelte:34-51`).
- Nav: `splitNav(shownModules(...), NAV_SLOTS[layout])` (`apps/desktop/src/lib/island/Shelf.svelte:57-59`); bar items come from `MODULE_TABS` (`apps/desktop/src/lib/island/modules.ts:4-11`), More entries carry a detail (weather temperature, music title) (`apps/desktop/src/lib/island/Shelf.svelte:61-72`).
- Left `Tabs` (`apps/desktop/src/lib/island/Shelf.svelte:97-105`) receives `onwarm` from context (`:55`); right `Tabs` holds the two sheets, Settings and Profile (`SHEETS` `:73-76`, rendered `:113`); Profile carries the account picture, and labels show only in Horizon.
- Horizon body: `left`, a `core` with `coreHead` (wing reserve, anchor, under), then `body` (`apps/desktop/src/lib/island/Shelf.svelte:125-131`).
- Alignment: `alignShelf` is attached to the root (`apps/desktop/src/lib/island/Shelf.svelte:90`). It is a no-op unless `data-layout` is horizon (`apps/desktop/src/lib/island/align.ts:37`), measures the anchor baseline and wing lines, and writes `top` and `marginTop` (`apps/desktop/src/lib/island/align.ts:71-94`). It re-runs on resize, DOM mutation and `document.fonts.ready` (`apps/desktop/src/lib/island/align.ts:88-92`).
- `alignWings` (`apps/desktop/src/lib/island/align.ts:16-31`): pure math for wing tops and line shifts. Test: `apps/desktop/tests/unit/lib/island/align.test.ts:5`.
- Consumers: every page file in the pages folder imports `Shelf`.

## Connected to

- **owns:** the `Tabs` instances it renders (`apps/desktop/src/lib/ui/Tabs.svelte`).
- **owned-by:** the page components (one per page under `pages/`).
- **joins:** [island-state-machine](island-state-machine.md) (`splitNav`, `shownModules`), [page-warm-loading](page-warm-loading.md) (warm context), [notch-sizes](notch-sizes.md) (`NAV_SLOTS`), `apps/desktop/src/lib/ui/Tabs.svelte`.
- **looks-like-but-is-not:** [island-shell](island-shell.md). The shell swaps pages; the shelf is the chrome each page draws.

## If you change this

- **Hits:** `Shelf.svelte`; `align.ts`; `apps/desktop/tests/unit/lib/island/align.test.ts`; `apps/desktop/tests/unit/lib/island/state.test.ts` (nav split); every page that wraps `<Shelf>`.
- **Does not hit:** `Island.svelte` page switching.

## See

- Source: `apps/desktop/src/lib/island/Shelf.svelte`, `apps/desktop/src/lib/island/align.ts`
- Rules: `apps/desktop/AGENTS.md`
