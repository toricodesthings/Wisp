---
type: object
cluster: ui
universe: live # live | leftover | ghost
status: verified
description: Tabs, the island's page navigation bar with hover-to-look, a More drawer and page warming
cites: [apps/desktop/src/lib/ui/Tabs.svelte, apps/desktop/src/lib/ui/Menu.svelte, apps/desktop/src/lib/ui/primitives/glide.svelte.ts, apps/desktop/src/lib/ui/primitives/Mark.svelte, apps/desktop/src/lib/island/Shelf.svelte, apps/desktop/src/lib/island/Island.svelte, apps/desktop/src/lib/pages/Settings.svelte, tools/oxlint-wisp.mjs]
stamp: 2d1a5473875e
---

# Tabs (page nav)

`ui/Tabs.svelte` is the island's page navigation: one button per page, a sliding mark, and a `More` slot that opens a [menu](menu.md) when the bar runs out of room. It is deliberately not [segmented](segmented.md).

## Why this shape

Tabs are navigation, not a choice of setting, so they keep their own hover-look and drawer. Hovering a tab warms that page's lazy chunk, so the click lands on code already loaded.

## Shape

- Props: `items` (≤ bar slots), `more` (overflow drawer items), `active`, `size` `sm` | `md`, `onselect`, `onlook`, `onwarm`. `apps/desktop/src/lib/ui/Tabs.svelte:9-18`.
- Hover opens the label after a delay; leaving closes after 200 ms. Constants `apps/desktop/src/lib/ui/Tabs.svelte:20-21`; `later` `:36-39`; `hold` clears the timer on teardown `:41`.
- Pointer enter sets `hovered`, calls `onwarm(id)` for real pages (not `more`), and reports the anchor position through `onlook`. `apps/desktop/src/lib/ui/Tabs.svelte:54-59`.
- `More` slot: pointer or click toggles a drawer; Enter/Space move focus into the list. `apps/desktop/src/lib/ui/Tabs.svelte:43-52`, `:87-117`.
- The drawer is a `Menu` with `below`, `align="end"`, `trigger={moreEl}`. `apps/desktop/src/lib/ui/Tabs.svelte:117-126`.
- The sliding mark is a `Glide` keyed `"pages"`. `apps/desktop/src/lib/ui/Tabs.svelte:31-34`, `:68`.

## Connected to

- **owns:** the hover-look state (`hovered`), the More drawer open timing, and the page-nav markup.
- **owned-by:** `island/Shelf.svelte` renders it in the horizon and vertical bars (`apps/desktop/src/lib/island/Shelf.svelte:95`) and for Settings (`:111`, `SETTINGS` `:72`).
- **joins:** `onwarm` goes up to `island/Island.svelte` `preloadPage` (`apps/desktop/src/lib/island/Island.svelte:86-104`), which is the [tab hover preload process](../../processes/ui-tab-hover-preload.md); `Menu` for the drawer; `Glide`/`Mark` for the mark.
- **looks-like-but-is-not:** [segmented](segmented.md), which is a settings choice and is lint-forbidden here (`switcher` rule exempts `ui/Tabs.svelte` on purpose).

## If you change this

- **Hits:** `island/Shelf.svelte` (props `items`, `more`, `size`), `island/Island.svelte` `preloadPage` and `warmKey`, the `NAV_SLOTS` count from `island/notch.ts` (Settings splits the page list with `NAV_SLOTS[layout]`, `apps/desktop/src/lib/pages/Settings.svelte:239`, which decides what lands in `More`), the `tabs` glide key `"pages"`, the `switcher` lint allowance in `tools/oxlint-wisp.mjs`.
- **Does not hit:** `Segmented`, `Settings` sections.

## See

- Source: `apps/desktop/src/lib/ui/Tabs.svelte`
- Rules: `apps/desktop/AGENTS.md` (Pages and UI pieces sections)
