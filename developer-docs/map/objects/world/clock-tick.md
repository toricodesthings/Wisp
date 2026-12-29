---
type: object
cluster: world
universe: live # live | leftover | ghost
status: verified
description: Shared minute/second wall-clock signal that UI reads through now("minute"|"second")
cites: [apps/desktop/src/lib/tick.svelte.ts, apps/desktop/tests/unit/lib/island/state.test.ts, apps/desktop/src/lib/pages/Clock.svelte, apps/desktop/src/lib/pages/Home.svelte, apps/desktop/src/lib/pages/Weather.svelte, apps/desktop/src/lib/pages/Music.svelte, apps/desktop/src/lib/ui/MusicBar.svelte, apps/desktop/src/lib/modules/finance.svelte.ts, apps/desktop/src/lib/island/Island.svelte, apps/desktop/src/lib/island/state.ts, apps/desktop/src/lib/time.ts]
stamp: 0acecfed0082
---

# Clock tick

The one reactive "what time is it" signal in the UI, exposed as `now("minute")` or `now("second")` from `src/lib/tick.svelte.ts`.

## Why this shape

Each precision keeps a single shared `Date` and one `setTimeout` chain, so any number of components reading `now()` share one timer. The subscriber is `createSubscriber` from `svelte/reactivity`, so the timer runs only while something reads it.

## Shape

- `createClock(precision)` builds one module-level clock per precision. `apps/desktop/src/lib/tick.svelte.ts:3-25`.
- Step is 1000 ms or 60 000 ms: `apps/desktop/src/lib/tick.svelte.ts:5`.
- Each wake-up re-aligns to the next step boundary (`delay = step - (d % step)`): `apps/desktop/src/lib/tick.svelte.ts:9-10`.
- The subscriber clears its timer on teardown: `apps/desktop/src/lib/tick.svelte.ts:19`.
- Public entry: `export function now(precision)`: `apps/desktop/src/lib/tick.svelte.ts:30-32`.

## Connected to

- **owns:** nothing.
- **owned-by:** none; it is a leaf utility.
- **joins:** readers in `apps/desktop/src/lib/pages/Clock.svelte:53`, `apps/desktop/src/lib/pages/Home.svelte:44-45`, `apps/desktop/src/lib/pages/Weather.svelte:36`, `apps/desktop/src/lib/pages/Music.svelte:98`, `apps/desktop/src/lib/ui/MusicBar.svelte:35`, `apps/desktop/src/lib/modules/finance.svelte.ts:159` and `apps/desktop/src/lib/island/Island.svelte:472`.
- **looks-like-but-is-not:** `time.ts` (formatting only, no timer): [time-format](time-format.md). The glance/done timers are in [timer](timer.md) and [pomodoro](pomodoro.md), not here.

## If you change this

- **Hits:** `tick.svelte.ts`; every `now("second")` reader (a second-precision subscriber wakes once per second, so changing the step changes every reader's cadence). `tests/unit/lib/island/state.test.ts` does not import it.
- **Does not hit:** `time.ts` and the `Date` formatters. Changing the formatting never changes the tick.

Note: `tests/unit/lib/island/state.test.ts` imports `src/lib/island/state.ts`, not `tick.svelte.ts`. No test imports the tick module (checked by grep of test imports).

## See

- Source: `apps/desktop/src/lib/tick.svelte.ts`
- Rules: `apps/desktop/AGENTS.md` (Svelte section), `AGENTS.md`
