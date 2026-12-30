---
type: object
cluster: world
universe: live # live | leftover | ghost
status: verified
description: Sky visuals for weather: temperature chart geometry, rain/snow particle planes, sky colour ramps
cites: [apps/desktop/src/lib/modules/sky.ts, apps/desktop/src/lib/modules/atmos.ts, apps/desktop/tests/unit/lib/modules/sky.test.ts, apps/desktop/tests/unit/lib/modules/atmos.test.ts, apps/desktop/src/lib/modules/weather.ts, apps/desktop/src/lib/ui/SkyChart.svelte, apps/desktop/src/lib/ui/SkyDome.svelte, apps/desktop/src/lib/ui/Atmos.svelte, apps/desktop/src/lib/ui/WeatherMedallion.svelte, apps/desktop/src/lib/pages/Weather.svelte, apps/desktop/src/lib/pages/Home.svelte, apps/desktop/src/lib/modules/clock.ts]
stamp: 03de43126a91
---

# Weather sky

Pure geometry and particle generation for the weather page's visuals: the 24-hour temperature line (`modules/sky.ts`) and the rain/snow planes behind the Atmos layer (`modules/atmos.ts`). The Svelte drawing lives in `ui/`.

## Why this shape

Both modules return plain numbers and strings so they can be tested without a DOM. `atmos.ts` uses a seeded generator so a given sky looks the same on every render.

## Shape

- `sky.ts`: chart size `W = 688`, `H = 170`, `PAD = 24`: `apps/desktop/src/lib/modules/sky.ts:3-5`. Monotone curve `monotone` `:15`. Colour `ramp(c, min, max, mode)` `:50`. `chartGeometry(hours, events)` `:71`.
- `atmos.ts`: `TILE = 220` and `STRENGTH` (light 0.6, moderate 1, heavy 1.6) `apps/desktop/src/lib/modules/atmos.ts:3-4`; `seeded(seed)` `:10`; `planes(kind, strength)` `:89`.
- Sky kind comes from the WMO table: `Sky` type at `apps/desktop/src/lib/modules/weather.ts:74-77`; rain/freezing/snow/fog mapping in `wmo()` `apps/desktop/src/lib/modules/weather.ts:111-116`.
- `sky.ts` imports `Hour`, `Phase`, `SunEvent` from `apps/desktop/src/lib/modules/weather.ts:1`; `atmos.ts` imports `Sky` at `:1`.

## Connected to

- **owns:** nothing stateful.
- **owned-by:** [weather-forecast](weather-forecast.md) (data); `pages/Weather.svelte` draws `SkyChart` and `Atmos`.
- **joins:** `ui/SkyChart.svelte` (Weather page), `ui/SkyDome.svelte` (Clock page, which uses `modules/clock.ts` geometry: see [clock-page](clock-page.md)), `ui/Atmos.svelte` (`ui` cluster, `ui/atmos`), also used on `pages/Home.svelte` and `pages/Weather.svelte`.
- **looks-like-but-is-not:** [clock-page](clock-page.md) dial geometry in `modules/clock.ts` (sun arc, not weather).

## If you change this

- **Hits:** `sky.ts` and `atmos.ts` with their tests; `ui/SkyChart.svelte`, `ui/Atmos.svelte` (shared by Home and Weather, so a change shows on both), `ui/WeatherMedallion.svelte` and `pages/Weather.svelte` (both import `sky.ts` helpers); the `Sky` type in `weather.ts` (both modules depend on it).
- **Does not hit:** the forecast fetch and cache. A new WMO code only needs `wmo()` and the `Sky` kind, not the fetch.

## See

- Source: `apps/desktop/src/lib/modules/sky.ts`, `apps/desktop/src/lib/modules/atmos.ts`
- Rules: `apps/desktop/AGENTS.md`, `AGENTS.md` (load the `tori-design` skill for any visual change)
