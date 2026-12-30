---
type: object
cluster: world
universe: live # live | leftover | ghost
status: verified
description: Locale-aware clock, date and duration strings; cached Intl.DateTimeFormat per locale and options
cites: [apps/desktop/src/lib/time.ts, apps/desktop/tests/unit/lib/time.test.ts, apps/desktop/src/lib/modules/clock.ts, apps/desktop/src/lib/modules/weather.ts, apps/desktop/src/lib/pages/Clock.svelte, apps/desktop/tests/unit/lib/modules/weather.test.ts]
stamp: b2a346cc3a4a
---

# Time format

Pure string helpers in `src/lib/time.ts` for hour/minute parts, dates, zone labels, durations and stopwatch/timer clock text.

## Why this shape

`Intl.DateTimeFormat` construction is far more expensive than formatting, so every helper goes through one memo keyed by locale and options. The comment states it: `apps/desktop/src/lib/time.ts:6`.

## Shape

- `formatter(locale, options)` memoises by `locale|JSON(options)`: `apps/desktop/src/lib/time.ts:6-14`.
- Hour cycle override: `hourCycle(format)` maps `12h`/`24h` to `h12`/`h23`: `apps/desktop/src/lib/time.ts:16-20`.
- `parts(date, locale, format)` splits the day-period suffix from the main time: `apps/desktop/src/lib/time.ts:27-49`.
- `dateLine`, `clockDate`, `shortDate`: `apps/desktop/src/lib/time.ts:51-67`.
- `zoneLabel(tz)` returns "City · Long generic zone name": `apps/desktop/src/lib/time.ts:68-76`.
- `duration(ms)` renders "2 h 5 min" / "5 min": `apps/desktop/src/lib/time.ts:78-85`.
- `clockText(ms, {centis})` renders the stopwatch/timer readout: `apps/desktop/src/lib/time.ts:87-99`.

## Connected to

- **owns:** nothing.
- **owned-by:** none.
- **joins:** `apps/desktop/src/lib/modules/weather.ts:1` (`duration`, `formatter`, `hourCycle`, `parts`), `apps/desktop/src/lib/modules/clock.ts:1` (`duration`, `parts`), `apps/desktop/src/lib/pages/Clock.svelte:26` (`clockDate`, `clockText`, `duration`, `parts`, `zoneLabel`). Tests in `tests/unit/lib/time.test.ts`.
- **looks-like-but-is-not:** [clock-tick](clock-tick.md) (the time source, not the formatter).

## If you change this

- **Hits:** `time.ts`; `weather.ts` helpers that call `parts`/`duration`/`hourCycle` (so weather sun and hour labels move too); `clock.ts`; `tests/unit/lib/time.test.ts`; `tests/unit/lib/modules/weather.test.ts`.
- **Does not hit:** `settings.clockFormat` storage (platform settings), which is only passed in as the `format` argument.

## See

- Source: `apps/desktop/src/lib/time.ts`
- Rules: `apps/desktop/AGENTS.md`
