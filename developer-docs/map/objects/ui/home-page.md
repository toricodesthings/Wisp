---
type: object
cluster: ui
universe: live # live | leftover | ghost
status: verified
description: The Home page, drawn two ways: horizon (wide notch with alcoves) and vertical (a compact column)
cites: [apps/desktop/src/lib/pages/Home.svelte, apps/desktop/src/lib/settings.ts, apps/desktop/src/lib/settings.svelte.ts, apps/desktop/src/lib/island/Shelf.svelte, apps/desktop/tests/unit/lib/modules/home.test.ts, apps/desktop/src/lib/island/Island.svelte]
stamp: a38f655f3aab
---

# Home page

`pages/Home.svelte` is the first page of the island: the clock, the timer and stopwatch glances, weather, and the music or sound bar. It renders one of two trees chosen by `settings.layout`: `horizon` or `vertical`.

## Why this shape

The same data appears in two geometries. Horizon is a wide bar with two alcoves flanking a clock crest; vertical is a narrow column with one anchor figure and widgets. Branching on `layout` in one file keeps the data bindings (timer, weather, media) shared while only the arrangement changes.

## Shape

- `layout` is `$derived(settings.layout)`. `apps/desktop/src/lib/pages/Home.svelte:42`.
- Horizon branch: `{#if layout === "horizon"}` `apps/desktop/src/lib/pages/Home.svelte:313`, a wide `Shelf` with `timerAlcove("l")`, `CelestialCrest` and a right alcove that is weather, `WeatherOffer`, or the stopwatch (`:314-342`).
- Vertical branch: `{:else}` `:343`, a `Shelf` with `timerWidget("l")` and an `Anchor` with the clock (`:350`); while the offer shows, the right side is the stopwatch and `WeatherOffer` sits below the pair (`:367`).
- Snippets: `timerAlcove` `:115`, `weatherAlcove` `:193`, `weatherPending` `:186`, `timerWidget` `:240`, `weatherWidget` `:270`, `stopwatchWidget` `:295`.
- The bottom bar: `bottomBar` `:104-113` picks `MusicBar` or `SoundBar` from `media.slotFor(layout)` (`:105`) unless Music is off (`settings.pagesOff`).
- The seconds tick faster only for a running timer or stopwatch, or horizon with analog face: `apps/desktop/src/lib/pages/Home.svelte:44`.
- Clock face toggles through `settings.clockFace` from the crest (`:331`).

## Connected to

- **owns:** the two arrangements and their snippets.
- **owned-by:** `island/Island.svelte` lazy-loads it (`LOADERS`) and `warmFirstOpen` preloads it (`apps/desktop/src/lib/island/Island.svelte:106-109`).
- **joins:** [home tiles](home-tiles.md) (`HomeAlcove`, `Widget`, `Anchor`); `island/Shelf.svelte` (frame and bottom slot); `settings` store for `layout`, `clockFace`, `clockFormat`, `pagesOff`; `CelestialCrest` and `MusicBar`/`SoundBar` in `ui/`.
- **looks-like-but-is-not:** the Clock page (`pages/Clock.svelte`), which reuses the same tile components for a full page; Home is the glance surface, not the page.

## If you change this

- **Hits:** both branches (`apps/desktop/src/lib/pages/Home.svelte:313` and `:343`) must change together; `tests/unit/lib/modules/home.test.ts` (geometry helpers); `settings.layout` values in [settings store](settings-store.md); the `NAV_SLOTS` and `openWidth` sizing from `island/notch.ts`; `apps/desktop/src/lib/island/Shelf.svelte`.
- **Does not hit:** the Settings page's layout picker, which only writes `settings.layout`.

## See

- Source: `apps/desktop/src/lib/pages/Home.svelte`
- Rules: `apps/desktop/AGENTS.md` (Window and island, Pages)
