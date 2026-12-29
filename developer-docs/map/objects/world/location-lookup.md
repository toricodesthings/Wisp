---
type: object
cluster: world
universe: live # live | leftover | ghost
status: verified
description: Device location via Windows Geolocator, cached 6 h in Rust; the only Rust weather input
cites: [apps/desktop/src-tauri/src/location.rs, apps/desktop/src-tauri/src/lib.rs, apps/desktop/src/lib/platform/window.ts, apps/desktop/src/lib/modules/weather.svelte.ts, apps/desktop/src/lib/pages/Clock.svelte, apps/desktop/src-tauri/src/network.rs]
stamp: 32f5fb587a62
---

# Location lookup

The `locate` Tauri command returns the device's `(lat, lon)` from the Windows Geolocator, cached for six hours in `src-tauri/src/location.rs`. The UI wrapper is `locate()` in `platform/window.ts`. Weather is its only caller.

## Why this shape

Geolocation is slow and prompts the user, so the Rust side caches coordinates and only logs when the status changes (`apps/desktop/src-tauri/src/location.rs:26-35`, `:58-60`). The weather store does not need to know why a location is missing.

## Shape

- TTL `CACHE_TTL = 6 h`: `apps/desktop/src-tauri/src/location.rs:4`.
- `LocationStatus` (Granted/Denied/Unavailable): `apps/desktop/src-tauri/src/location.rs:6-11`.
- `LocationCache::cached` honours the TTL: `apps/desktop/src-tauri/src/location.rs:20-24`. `record` clears coordinates on `Denied`: `:26-35`.
- Command `locate` (cache first, then blocking Geolocator on a worker): `apps/desktop/src-tauri/src/location.rs:44-62`; `spawn_blocking` at `:53`.
- Windows path: access check `:101-103` (`Denied` at `:102`), status mapping `:112-116`; non-Windows returns `Unavailable` (`:119-122`).
- Registration: `apps/desktop/src-tauri/src/lib.rs:11` (`pub mod location`) and `location::locate` in the handler list at `apps/desktop/src-tauri/src/lib.rs:168`.
- UI wrapper: `invoke("locate")` in `apps/desktop/src/lib/platform/window.ts:143-149`.
- Consumer: `apps/desktop/src/lib/modules/weather.svelte.ts:82-90`.

## Connected to

- **owns:** the coordinate cache (in process memory, not persisted).
- **owned-by:** none.
- **joins:** [weather-forecast](weather-forecast.md) (`apps/desktop/src/lib/modules/weather.svelte.ts:87`). The Clock page's "Set a place" button calls `onopenlocation` (`apps/desktop/src/lib/pages/Clock.svelte:537`; [clock-page](clock-page.md)).
- **looks-like-but-is-not:** `network.rs` Wi-Fi lookups (machine cluster, `machine/network`), which read Wi-Fi profiles and do not give coordinates.

## If you change this

- **Hits:** `location.rs` and the `locate` signature (`Option<(f64, f64)>` becomes `[number, number] | null` in `platform/window.ts`); `weather.svelte.ts` (any `null` is treated as `locationDenied`, `:82-88`, so an "unavailable" result shows the denied state); `lib.rs` handler list.
- **Does not hit:** `settings.place`. A manually chosen place skips `locate()` entirely (`apps/desktop/src/lib/modules/weather.svelte.ts:83-86`).

Note: `locate` returns `None` for both denied and unavailable. The weather store reports both as `locationDenied`. Verify before changing that UI copy.

## See

- Source: `apps/desktop/src-tauri/src/location.rs`
- Rules: `apps/desktop/src-tauri/AGENTS.md`, `MANIFESTO.md` (privacy: read location only when needed)
