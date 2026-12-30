---
type: process
status: verified
description: Weather resolves a place or device location, fetches Open-Meteo, caches it, refreshes every 30 min
consumes: [../objects/world/location-lookup.md, ../objects/world/weather-forecast.md]
produces: [../objects/world/weather-forecast.md, ../objects/world/weather-sky.md]
cites: [apps/desktop/src/lib/modules/weather.svelte.ts, apps/desktop/src/lib/modules/weather.ts, apps/desktop/src/lib/platform/window.ts, apps/desktop/src-tauri/src/location.rs, apps/desktop/src/lib/pages/Weather.svelte, apps/desktop/src/lib/pages/Home.svelte]
cluster: world
stamp: d8cd3b4bfeb6
---

# Weather refresh

When weather is on, the store fetches a forecast for the chosen place or the device location, caches it, and refetches when it is older than 30 minutes or the place changes. Stale data is shown with its age, never as fresh.

## Input → Movement → Output

Settings change, the page opens, or the 30 min interval fires. `refreshWeather` calls `resolveLocation` (saved place, else `locate()`), then `fetchForecast` calls Open-Meteo and writes the result to `wisp.weather.v2`. Consumers read `weather.data` through the derived getters, and the sky visuals draw from the same data.

## Why this shape

The effect re-runs on `settings.weather` and `settings.place`, so reset and undo also refresh. Coordinates are rounded to 2 dp before the request, so a small move does not change the cache key (`placeKey` at `apps/desktop/src/lib/modules/weather.ts:345-346`).

## Steps

1. Refresh effect runs when `settings.weather` or `settings.place` changes, and sets a 30 min interval: `apps/desktop/src/lib/modules/weather.svelte.ts:106-115`.
2. Gate on enabled and age: `apps/desktop/src/lib/modules/weather.svelte.ts:82-83`.
3. Saved place first, else device location: `apps/desktop/src/lib/modules/weather.svelte.ts:88-98`; `locate()` at `:94`, Rust side `apps/desktop/src-tauri/src/location.rs:44-62`.
4. Fetch and validate `current`: `apps/desktop/src/lib/modules/weather.svelte.ts:54-64`; URL built by `forecastUrl` `apps/desktop/src/lib/modules/weather.ts:52-65`.
5. Cache and stamp: `apps/desktop/src/lib/modules/weather.svelte.ts:68-73`.
6. Staleness shown as "Updated N h ago" after 90 min: `apps/desktop/src/lib/modules/weather.ts:67-69`, `apps/desktop/src/lib/modules/weather.svelte.ts:149-152`, read by `apps/desktop/src/lib/pages/Weather.svelte:160` and `apps/desktop/src/lib/pages/Home.svelte:225`.

## If you change this

- **Hits:** `REFRESH_MS` and `CACHE_KEY` (`apps/desktop/src/lib/modules/weather.svelte.ts:24-25`); `forecastUrl` field list (a new field needs the cache key bumped); `location.rs` cache TTL if coordinates should be fresher.
- **Does not hit:** the Rust side. Weather never calls Rust for data, only for location.

## See

- Objects: [weather-forecast](../objects/world/weather-forecast.md), [location-lookup](../objects/world/location-lookup.md), [weather-sky](../objects/world/weather-sky.md)
- Source: `apps/desktop/src/lib/modules/weather.svelte.ts`
