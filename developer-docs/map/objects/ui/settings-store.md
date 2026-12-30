---
type: object
cluster: ui
universe: live # live | leftover | ghost
status: verified
description: The settings shape, its parse-with-defaults rules, and the reactive store that persists to localStorage
cites: [apps/desktop/src/lib/settings.ts, apps/desktop/src/lib/settings.svelte.ts, apps/desktop/tests/unit/lib/settings.test.ts, apps/desktop/src/lib/mascot/face.ts, apps/desktop/src/lib/mascot/rig.ts, apps/desktop/src/lib/time.ts]
stamp: 9faf2cd9681f
---

# Settings store

`settings.ts` defines the `Settings` shape, `DEFAULTS` and a pure `parse` that turns stored JSON into a valid `Settings`. `settings.svelte.ts` wraps it in a `$state` object, saves it to `localStorage` under `wisp.settings`, and offers `reset()` with a restore function.

## Why this shape

Pages write fields in place (`settings.layout = ...`), so the store is one reactive object rather than setters. Persistence follows the object, so every write saves without each page knowing about storage. `parse` never throws: bad or missing input falls back field by field to `DEFAULTS`, so an old or hand-edited file keeps the rest.

## Shape

- Types: `Layout` `apps/desktop/src/lib/settings.ts:8`, `GlassMode` `:10`, `ClockFace` `:9`, `Calm` `:11`, `ModuleId` from `MODULES` `:17-18`, `Place` `:21`.
- `Settings` type: `layout`, `glass`, `clockFace`, `clockFormat`, `hideFullscreen`, `follow`, `expressions`, `sleepWhenIdle`, `calm`, `weather`, `lyrics`, `place`, `timerPreset`, `live`, `tempUnit`, `currency`, `tint`, `face`, `matchAccent`, `pageOrder`, `pagesOff`, `lastSpeedTest`, `cpuTemperature`, `notesShelf` `apps/desktop/src/lib/settings.ts:23-49`.
- `SETTINGS_KEY = "wisp.settings"` `:51`; `DEFAULTS` `:53-84` (layout `horizon`, glass `mica`, clock `digital`, `pageOrder` all modules, `tint` `frost`).
- `parse` `:150-163`: enum fields accept only listed strings; `pageOrder` drops unknown and duplicate ids and appends missing ones (`:142-142`, `parseModules` `:104-107`); `pagesOff` never holds `clock` or `weather` (`:143`); `sleepWhenIdle` migrates an old `sleepAtNight` key (`:159-159`); `tint` must be a key of `TINTS` (`:132`).
- Store: `settings = $state(load())` `apps/desktop/src/lib/settings.svelte.ts:11`; persistence `$effect.root` + `$effect` writing `JSON.stringify(settings)` `:13-19`.
- `reset()` keeps `lastSpeedTest` and returns an undo closure `apps/desktop/src/lib/settings.svelte.ts:22-36` (`lastSpeedTest` kept at `:33`).

## Connected to

- **owns:** the shape, defaults, parse rules and persistence.
- **owned-by:** none; it is the source.
- **joins:** [settings page](settings-page.md), [customize page](customize-page.md) and the Home page read and write it; `mascot/face.ts` (`parseFace`, `Face`) and `mascot/rig.ts` (`TINTS`) are imported by `settings.ts`; `modules/system.ts` supplies `StoredSpeed`; `time.ts` supplies `ClockFormat`.
- **looks-like-but-is-not:** the Rust-side settings or the Cadence account sync (not in this store); `localStorage` is the only persistence here.

## If you change this

- **Hits:** `settings.ts` `Settings`, `DEFAULTS` and `parse` together; `tests/unit/lib/settings.test.ts` (one test per field); any reader of the changed field (grep `settings.<field>`); the old-key migration if a key is renamed (keep `sleepAtNight` working).
- **Does not hit:** the `SETTINGS_KEY` value only if you accept that every user's stored settings are dropped.

## See

- Source: `apps/desktop/src/lib/settings.ts`, `apps/desktop/src/lib/settings.svelte.ts`
- Rules: `apps/desktop/AGENTS.md`; the store's `$effect.root` (`apps/desktop/src/lib/settings.svelte.ts:13-14`) is the allowed exception for a browser persistence subscription, and its one-line why is at `:13`.
