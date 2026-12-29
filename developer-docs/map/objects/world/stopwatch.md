---
type: object
cluster: world
universe: live # live | leftover | ghost
status: verified
description: Count-up stopwatch with laps, persisted under wisp.stopwatch and a 5 s undo on reset
cites: [apps/desktop/src/lib/modules/stopwatch.ts, apps/desktop/src/lib/modules/stopwatch.svelte.ts, apps/desktop/tests/unit/lib/modules/stopwatch.test.ts, apps/desktop/src/lib/pages/Clock.svelte, apps/desktop/src/lib/pages/Home.svelte, apps/desktop/src/lib/modules/undo.ts, apps/desktop/src/lib/island/state.ts]
stamp: 4d1a39736374
---

# Stopwatch

A count-up timer kept as `accumulated` plus an optional `startedAt`, with a list of lap durations. The pure reducer is in `src/lib/modules/stopwatch.ts`; the store in `stopwatch.svelte.ts` persists it.

## Why this shape

Like the [timer](timer.md), elapsed time is derived from `startedAt` and the current clock, so the display stays right without a running interval. The Clock page's rAF loop only drives the readout (see [clock-page](clock-page.md)).

## Shape

- Persistence key `wisp.stopwatch`: `apps/desktop/src/lib/modules/stopwatch.ts:3`, written in `commit()` at `apps/desktop/src/lib/modules/stopwatch.svelte.ts:33`.
- Undo window: `UNDO_MS = 5000` at `apps/desktop/src/lib/modules/stopwatch.ts:4`; `undoTimer` wiring at `apps/desktop/src/lib/modules/stopwatch.svelte.ts:23`.
- Parse: `parseStopwatch` `apps/desktop/src/lib/modules/stopwatch.ts:32-44`.
- Derived values: `elapsed` `:48-50`, `currentLap` `:52-55`, `best` (min lap) `:57-60`.
- Reducer `reduceStopwatch` `:87-103`. Lap prepends the current lap: `:94-95`. Reset stores an undo snapshot: `:71-85`. `expireUndo` `:100-101`.
- Store methods `toggle`, `start`, `pause`, `lap`, `reset`, `undo`: `apps/desktop/src/lib/modules/stopwatch.svelte.ts:35-76`.
- No glance is raised for the stopwatch: there is no done listener. `apps/desktop/src/lib/island/state.ts:23-25` only reads its running flag.

## Connected to

- **owns:** lap list and the reset undo.
- **owned-by:** [clock-page](clock-page.md) (stopwatch stage; lap button calls `stopwatch.lap()` at `apps/desktop/src/lib/pages/Clock.svelte:445`).
- **joins:** `apps/desktop/src/lib/pages/Home.svelte:65` reads `stopwatch.best()`; `apps/desktop/src/lib/pages/Clock.svelte:267` reads `best()` for the lap summary.
- **looks-like-but-is-not:** [timer](timer.md) (countdown with done glance); `tick.svelte.ts` (the wall clock, not the stopwatch).

## If you change this

- **Hits:** `stopwatch.ts` and `tests/unit/lib/modules/stopwatch.test.ts`; `stopwatch.svelte.ts`; saved `wisp.stopwatch` shape (`accumulated`, `startedAt`, `laps`); Home's best-lap readout; the Clock stopwatch stage.
- **Does not hit:** `UNDO_MS` is shared in value with the timer, but each file declares its own constant; changing one does not change the other.

## See

- Source: `apps/desktop/src/lib/modules/stopwatch.ts`, `apps/desktop/src/lib/modules/stopwatch.svelte.ts`
- Rules: `apps/desktop/AGENTS.md`
