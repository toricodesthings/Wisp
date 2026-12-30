---
type: object
cluster: world
universe: live # live | leftover | ghost
status: verified
description: The Clock page: four tools (clock, timer, pomodoro, stopwatch) and the dial geometry behind them
cites: [apps/desktop/src/lib/pages/Clock.svelte, apps/desktop/src/lib/modules/clock.ts, apps/desktop/tests/unit/lib/modules/clock.test.ts, apps/desktop/src/lib/island/Shelf.svelte, apps/desktop/src/lib/island/Island.svelte, apps/desktop/src/lib/ui/SkyDome.svelte, apps/desktop/src/lib/time.ts, apps/desktop/src/lib/pages/Weather.svelte]
stamp: 184c0fc4f025
---

# Clock page

`src/lib/pages/Clock.svelte` is one lazy page that hosts four tools, switched by a `ClockTool` value (`clock` | `timer` | `pomodoro` | `stopwatch`), and `src/lib/modules/clock.ts` holds the pure geometry for its sky dial, fuse and ribbon.

## Why this shape

The page holds no timer state of its own. Each tool reads a store (`timer`, `pomodoro`, `stopwatch`) and the page only chooses which stage to draw, so the same state shows on Home and in the Island's glances.

## Shape

- Props: `tool`, `ontool`, `onnavigate`, `onopenlocation`: `apps/desktop/src/lib/pages/Clock.svelte:45-52`.
- `ClockTool` type: `apps/desktop/src/lib/modules/clock.ts:4`.
- Tool list and selection: `TOOLS` at `apps/desktop/src/lib/pages/Clock.svelte:423`, `selectTool` at `:430`, which calls `ontool(next)` at `:441`.
- Stage per tool: clock `:518`, timer `:568`, pomodoro `:684`. Stopwatch lap button calls `stopwatch.lap()` at `:445`.
- A `requestAnimationFrame` loop runs only while the stopwatch tool is shown and running: `apps/desktop/src/lib/pages/Clock.svelte:62-72`. It is a `$effect` with a one-line reason; it is the only `$effect` in this card's files.
- Clock tool "now" comes from [clock-tick](clock-tick.md): `apps/desktop/src/lib/pages/Clock.svelte:58`.
- Dial geometry (pure, tested in `tests/unit/lib/modules/clock.test.ts`): `W = 688` `modules/clock.ts:6`, `skyDomeGeometry` `:60`, `solarSummary` `:104`, `fuseGeometry` `:209`, `splitRibbonGeometry` `:246`.
- Imports `Shelf`/`Page` from the island: `apps/desktop/src/lib/pages/Clock.svelte:21-22`.

## Connected to

- **owns:** the four tools above as stages (see [timer](timer.md), [stopwatch](stopwatch.md), [pomodoro](pomodoro.md)); the sky dial is drawn by `ui/SkyDome.svelte` (`ui` cluster, `ui/sky-dome`).
- **owned-by:** `island/Island.svelte` (`LOADERS` in `island/Island.svelte` lazy-loads it, per `apps/desktop/AGENTS.md`).
- **joins:** [weather-forecast](weather-forecast.md) (`apps/desktop/src/lib/pages/Clock.svelte:19`, sun and weather on the dial).
- **looks-like-but-is-not:** `pages/Weather.svelte` (its own page, [weather-sky](weather-sky.md)); the Home clock.

## If you change this

- **Hits:** `pages/Clock.svelte`; `modules/clock.ts` and `tests/unit/lib/modules/clock.test.ts`; `ClockTool` state in `island/Island.svelte` (`clockTool` at `:161`, `ontool` at `:938`); the timer/pomodoro/stopwatch stages.
- **Does not hit:** `tick.svelte.ts`, which the page reads but does not own (see [clock-tick](clock-tick.md)).

## See

- Source: `apps/desktop/src/lib/pages/Clock.svelte`
- Rules: `apps/desktop/AGENTS.md` (Pages)
