---
type: object
cluster: world
universe: live # live | leftover | ghost
status: verified
description: Open-Meteo forecast fetched from the webview, cached in localStorage, refreshed every 30 min
cites: [apps/desktop/src/lib/modules/weather.ts, apps/desktop/src/lib/modules/weather.svelte.ts, apps/desktop/tests/unit/lib/modules/weather.test.ts, apps/desktop/src/lib/platform/window.ts, apps/desktop/src/lib/pages/Home.svelte, apps/desktop/src/lib/pages/Weather.svelte, apps/desktop/src/lib/pages/Clock.svelte, apps/desktop/src/lib/settings.ts, apps/desktop/src-tauri/src/location.rs]
stamp: 9311479c3b5e
---

# Weather forecast

The forecast is fetched directly by the webview from Open-Meteo. Pure parsing and WMO mapping live in `src/lib/modules/weather.ts`; the reactive `weather` object in `weather.svelte.ts` owns fetching, caching and refresh. Rust does not fetch weather; it only resolves the device location ([location-lookup](location-lookup.md)).

## Why this shape

The request goes to `api.open-meteo.com` from the UI, so no Rust pool is involved. The cache key is versioned (`wisp.weather.v2`) because a forecast cached before the wind, hourly and week fields existed would render half-empty (`apps/desktop/src/lib/modules/weather.svelte.ts:24-25`).

## Shape

- Forecast URL: `forecastUrl` `apps/desktop/src/lib/modules/weather.ts:52-65` (host at `:64`); coordinates rounded to 2 dp (`:53-54`).
- Stale threshold 90 min: `isStale` `apps/desktop/src/lib/modules/weather.ts:67-69`.
- WMO code table and sky kind: `wmo()` `apps/desktop/src/lib/modules/weather.ts:110-115`.
- Next change in the next 12 h: `change` `apps/desktop/src/lib/modules/weather.ts:165-178`; `describe` `:182-202`.
- `hours()` (24-entry window, night flag) `:217-243`; `week()` `:247-257`; `sunEvents` `:261-273`; `sun()` `:310-343`; `placeKey` `:345-346`.
- Store: cache key and 30 min interval `apps/desktop/src/lib/modules/weather.svelte.ts:25-26`; `loadCache` `:30-42`; `fetchForecast` `:52-80` (the `fetch` at `:55`); `resolveLocation` `:82-90` (uses `settings.place` or `locate()` at `:87`); `refreshWeather` `:92-105`.
- Refresh is driven by an `$effect.root` at `:107-116` that re-runs on `settings.weather`/`settings.place` changes; a one-line comment at `:107` gives the reason.
- Public API (`describe`, `hours`, `next`, `enable`, `dismissOffer`): `apps/desktop/src/lib/modules/weather.svelte.ts:118-211`.

## Connected to

- **owns:** the `wisp.weather.v2` localStorage entry.
- **owned-by:** none (leaf data).
- **joins:** [location-lookup](location-lookup.md) (`locate()`); [weather-sky](weather-sky.md) (`Hour`, `SunEvent`, `Sky` types); [time-format](time-format.md); [clock-page](clock-page.md) (`apps/desktop/src/lib/pages/Clock.svelte:17`); `pages/Home.svelte:69,90` (summary and current hour); `apps/desktop/src/lib/pages/Weather.svelte:54` (hourly list). Settings keys `settings.weather`, `settings.place`, `settings.tempUnit` live in `apps/desktop/src/lib/settings.ts`.
- **looks-like-but-is-not:** Finance's Yahoo feed (different host, Rust-side); `island/` weather glances (none in `weather.svelte.ts`).

## If you change this

- **Hits:** `weather.ts` and `tests/unit/lib/modules/weather.test.ts`; `weather.svelte.ts`; bump `CACHE_KEY` when the stored shape changes (old entries must not be read as new); `pages/Weather.svelte`, `pages/Home.svelte`, `pages/Clock.svelte`; [weather-sky](weather-sky.md) (types).
- **Does not hit:** `location.rs`. Changing the coordinate source does not change the request shape.

## See

- Source: `apps/desktop/src/lib/modules/weather.ts`, `apps/desktop/src/lib/modules/weather.svelte.ts`
- Rules: `apps/desktop/AGENTS.md`
