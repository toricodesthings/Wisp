---
type: object
cluster: ui
universe: live # live | leftover | ghost
status: verified
description: Icon, the SVG renderer over the ICONS path table, and GLYPHS for weather art
cites: [apps/desktop/src/lib/ui/Icon.svelte, apps/desktop/src/lib/ui/icons.ts, apps/desktop/src/lib/ui/glyphs.ts, apps/desktop/src/lib/ui/WeatherGlyph.svelte, apps/desktop/src/lib/pages/Settings.svelte, apps/desktop/src/lib/ui/WeatherMedallion.svelte, tools/oxlint-wisp.mjs]
stamp: 526c78751a49
---

# Icons (Icon, ICONS, GLYPHS)

`ui/icons.ts` is one table of SVG path strings keyed by name (`ICONS`, `IconName`); `ui/Icon.svelte` draws one of them as a 24-unit line icon. `ui/glyphs.ts` (`GLYPHS`) holds the larger weather artwork used by `WeatherGlyph.svelte`.

## Why this shape

Every icon shares one stroke and viewBox, so a new icon is a table entry, not a new component. Icon names are a closed union, so a page cannot ask for an icon that does not exist.

## Shape

- `ICONS` is an object of path strings; `IconName` (`apps/desktop/src/lib/ui/icons.ts:127`) is its key union. `apps/desktop/src/lib/ui/icons.ts:1` starts the table; examples used by settings: `cog` `:37`, `key` `:54`, `eyes` `:84`, `terminal` `:100`.
- `Icon` props: `name`, `size` (default 18), `class`. `apps/desktop/src/lib/ui/Icon.svelte:4-5`. It renders `{@html ICONS[name]}` in an `aria-hidden` svg. `apps/desktop/src/lib/ui/Icon.svelte:8-9`.
- Stroke 1.6, round caps and joins, `fill: none`, `stroke: currentColor` `apps/desktop/src/lib/ui/Icon.svelte:13-21`. Icons are decorative; a label must come from the surrounding control (lint `iconLabel` only checks `Button`, `tools/oxlint-wisp.mjs:244`).
- `GLYPHS` `apps/desktop/src/lib/ui/glyphs.ts:25`, with `GlyphName` `:38`; helpers `rays`, `flake`, cloud paths `:1-15`.
- `WeatherGlyph` imports `GLYPHS` `apps/desktop/src/lib/ui/WeatherGlyph.svelte:2`; `apps/desktop/src/lib/ui/WeatherMedallion.svelte:7` and `:66` render it.

## Connected to

- **owns:** the icon table and the stroke rules.
- **owned-by:** none.
- **joins:** [button](button.md), [segmented](segmented.md) (`item.icon`), [menu](menu.md) (`icon`, `trailingIcon`), [tabs](tabs.md), [search field](search-field.md), [settings card and row](settings-card-and-row.md) (`info` icon).
- **looks-like-but-is-not:** `WeatherGlyph` (weather art, not a UI icon) and the Lucide icon set the Tori rules mention: this repo draws its own paths.

## If you change this

- **Hits:** any `IconName` literal in the 15 files that import `icons.ts` (a removed key is a type error); the Tori Design icon rules (Lucide, labelled icons) that the tori-review checks; `WeatherGlyph` for `GLYPHS` keys.
- **Does not hit:** `Icon.svelte` size prop callers; the stroke width is shared.

## See

- Source: `apps/desktop/src/lib/ui/icons.ts`, `apps/desktop/src/lib/ui/Icon.svelte`, `apps/desktop/src/lib/ui/glyphs.ts`
- Rules: `apps/desktop/AGENTS.md` (UI pieces section)
