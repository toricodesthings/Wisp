---
type: object
cluster: ui
universe: live # live | leftover | ghost
status: verified
description: The Home glance tiles: Widget (figure + line), Anchor (big clock figure), HomeAlcove (side card with dial)
cites: [apps/desktop/src/lib/ui/Widget.svelte, apps/desktop/src/lib/ui/Anchor.svelte, apps/desktop/src/lib/ui/HomeAlcove.svelte, apps/desktop/src/lib/ui/CornerLink.svelte, apps/desktop/src/lib/pages/Home.svelte, apps/desktop/src/lib/pages/Clock.svelte, apps/desktop/src/lib/pages/Weather.svelte, apps/desktop/src/app.css, apps/desktop/src/lib/island/Shelf.svelte]
stamp: c14b1d55189e
---

# Home tiles (Widget, Anchor, HomeAlcove)

Three shared tiles draw one glanceable fact each: `Widget` is a figure with a unit and a line, `Anchor` is the large clock figure, and `HomeAlcove` is a side card with a dial and copy, optionally tappable. All three take `pending` and draw a Skeleton twin.

## Why this shape

Each tile holds one fact and one line of words, the Law 1 "one fact per line" rule. `horizon` and `vertical` differ only in the tile's `layout` prop, so the same `Widget` serves both arrangements.

## Shape

- `Widget`: props `side` (`l`|`r`), `layout` (`horizon`|`vertical`), `lead`, `top`, `figure`, `unit`, `figureTone` (`ink`|`accent`|`soft`), `figureSize`, `line`, `pending`. `apps/desktop/src/lib/ui/Widget.svelte:5-16` (destructure `:17-28`).
- `Widget` pending: skeleton dial and figure plus line skeleton `apps/desktop/src/lib/ui/Widget.svelte:33-35`, `:50-51`; `top` replaces lead and figure `:36-38`.
- `Anchor`: props `main`, `seconds`, `suffix`, `suffixSize`, `tone` (`ink`|`accent`|`lunar`), `pending`. `apps/desktop/src/lib/ui/Anchor.svelte:3-11`; pending `:19`.
- `HomeAlcove`: props `side`, `wash`, `washActive`, `stale`, `label`, `onclick`, `backdrop`, `dial`, `pending`, `children`. `apps/desktop/src/lib/ui/HomeAlcove.svelte:6-17`. Tap target and `CornerLink` only when `onclick` and not pending `:38-41`; pending dial `:43`.
- Callers: `Home.svelte` (`Widget` at `:266`, `:297-344`; `Anchor` `:398`; `HomeAlcove` `:116`, `:153`, `:186`, `:197`, `:248`), `Clock.svelte` (`Widget` `:914`, `:937`; `Anchor` `:928`, `:953`, `:993`, `:1072`), `Weather.svelte` (`Widget` `:90-168`; `Anchor` `:93`, `:150`).

## Connected to

- **owns:** the figure, unit and line markup of a tile; the alcove's wash and stale state.
- **owned-by:** [home page](home-page.md) and the Clock and Weather pages draw with them.
- **joins:** [skeleton twin](skeleton-twin.md) for `pending`; `CornerLink` (`ui/CornerLink.svelte`, a tap affordance on the alcove).
- **looks-like-but-is-not:** [settings card and row](settings-card-and-row.md) (preferences, not facts); the `island/` `Peek` and `Glance` views, which show one moment in the island rather than a page tile.

## If you change this

- **Hits:** the call sites in Home, Clock and Weather (11 `Widget`, 7 `Anchor`, 5 `HomeAlcove`); the Skeleton shapes (`w`/`h` values `apps/desktop/src/lib/ui/Widget.svelte:34`, `apps/desktop/src/lib/ui/HomeAlcove.svelte:43`) that must match the real figure size; `--anchor-size` (`ui/Anchor.svelte:28`, set by `island/Shelf.svelte:151`) and `--alcove-wash` (`ui/HomeAlcove.svelte:34`).
- **Does not hit:** `WeatherMedallion` and `CelestialCrest`, which are inner art, not the tile frame.

## See

- Source: `apps/desktop/src/lib/ui/Widget.svelte`, `apps/desktop/src/lib/ui/Anchor.svelte`, `apps/desktop/src/lib/ui/HomeAlcove.svelte`
- Rules: `apps/desktop/AGENTS.md` (UI pieces section: loading twins)
