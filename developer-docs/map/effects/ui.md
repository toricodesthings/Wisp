---
title: UI effects
description: What a change to shared UI primitives, Menu, tabs, settings shape or the Home layout reaches first
---

# UI effects

Risky changes in the `ui` cluster and what each one reaches first. Hits are first-order only. Open the card named in the row before editing.

| If you change | Open these cards | First-order hits |
| --- | --- | --- |
| `Button` props or variants (`control`, `lit`, `ghost`, sizes) | [button](../objects/ui/button.md) | 23 importing files, mostly Settings, Customize, Home; the `iconLabel` and `primitives` rules in `tools/oxlint-wisp.mjs` |
| `Segmented` item shape (`id`, `label`, `icon`, `swatch`, `dot`, `running`, `hot`) or `size` | [segmented](../objects/ui/segmented.md) | 10 importing files; Settings option constants `pages/Settings.svelte`; `switcher` and `primitives` lint rules |
| `Skeleton` props (`w`, `h`, `r`) or a `pending` prop on `Widget`, `Anchor`, `HomeAlcove` | [skeleton-twin](../objects/ui/skeleton-twin.md), [home-tiles](../objects/ui/home-tiles.md) | the 3 tile components and their Home, Clock, Weather call sites; `noLoadingCopy` lint rule |
| `Glide` or `Mark` (measuring, `resting` memory, transition) | [glide-mark](../objects/ui/glide-mark.md) | `Segmented.svelte`, `Tabs.svelte`, `pages/Weather.svelte`; `tests/integration/lib/ui/primitives/glide.test.ts` (reads the source file by name) |
| `HoverPlate` or `Plate` (plate timing, radius) | [hover-plate](../objects/ui/hover-plate.md) | `pages/Music.svelte` (card, row, resume plates), `pages/Weather.svelte` (week plate) |
| `Menu` props, its `fit` or `dismiss`, or `menuFit.ts` (`fitMenu`) | [menu](../objects/ui/menu.md) | 12 `<Menu>` call sites (Tabs `more` drawer, Settings, Clock, Music, notes menus, `OutputPicker`, `system/PowerMode`); `tests/unit/lib/ui/menuFit.test.ts` |
| `Tabs` props (`items`, `more`, `size`, `onwarm`) or its hover timing | [tabs](../objects/ui/tabs.md), [tab hover preload](../processes/ui-tab-hover-preload.md) | `island/Shelf.svelte` (both bars and Settings), `island/Island.svelte` `preloadPage`; `switcher` lint allowance |
| `Search` props or its markup | [search-field](../objects/ui/search-field.md) | 7 call sites (Settings place search, Finance, Music, notes, dev); `searchField` lint rule |
| `Group` or `PrefRow` markup or props | [settings-card-and-row](../objects/ui/settings-card-and-row.md) | `pages/Settings.svelte` group and row calls, `pages/Customize.svelte` preview group |
| `Settings` type, `DEFAULTS` or `parse` (any key, enum or migration) | [settings-store](../objects/ui/settings-store.md), [setting change](../processes/ui-setting-change.md) | every `settings.<field>` reader; `tests/unit/lib/settings.test.ts`; `SETTINGS_KEY` (dropping it resets every user's stored settings) |
| `settings.layout` values (`horizon`, `vertical`) or the Home branch | [home-page](../objects/ui/home-page.md), [settings-page](../objects/ui/settings-page.md) | both branches of `pages/Home.svelte`; the Layout `Segmented` `pages/Settings.svelte`; `island/notch.ts` `NAV_SLOTS`, `openWidth`; `island/Shelf.svelte` |
| `settings.tint`, `face` or `matchAccent` defaults | [customize-page](../objects/ui/customize-page.md), [settings-store](../objects/ui/settings-store.md) | `pages/Customize.svelte` reset; mascot `mascot/face.ts` ranges; the mascot cards in the `mascot` cluster |
| `Icon` or `ICONS` names (renaming or removing a key) | [icons](../objects/ui/icons.md) | every `IconName` literal (a removed key is a type error); `WeatherGlyph.svelte` for `GLYPHS` |
| `reorder.ts` drag maths or `arrows.ts` `arrowStep` | [drag-reorder](../objects/ui/drag-reorder.md) | `ui/notes/NoteBoard.svelte`, `ui/notes/NoteShelf.svelte`, `ui/notes/noteCollection.ts`, `Segmented` arrow keys; no test imports these files directly |
| `Slider` props (`value`, `min`, `max`, `step`, `label`, `width`, `onchange`) | [customize-page](../objects/ui/customize-page.md) | `Customize.svelte`, and every volume control through `ui/primitives/VolumeSlider.svelte` |
| A shared primitive's look (fill, hover, radius) in `app.css` (`row`, `float`, `toggle`, `--row-hover`) | [button](../objects/ui/button.md), [hover-plate](../objects/ui/hover-plate.md), [menu](../objects/ui/menu.md) | every primitive and feature surface that uses the utility; `tests/unit/lib/accent.test.ts` and `tests/unit/app.test.ts` for contrast |
