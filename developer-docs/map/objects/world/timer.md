---
type: object
cluster: world
universe: live # live | leftover | ghost
status: verified
description: Countdown timer: pure reducer in timer.ts, persisted store in timer.svelte.ts, done-glance hook
cites: [apps/desktop/src/lib/modules/timer.ts, apps/desktop/src/lib/modules/timer.svelte.ts, apps/desktop/tests/unit/lib/modules/timer.test.ts, apps/desktop/src/lib/island/Island.svelte, apps/desktop/src/lib/modules/undo.ts, apps/desktop/src/lib/pages/Clock.svelte, apps/desktop/src/lib/modules/pomodoro.svelte.ts]
stamp: 7d66c57b5e19
---

# Timer

A countdown stored as an absolute `endsAt` epoch (or `pausedLeft` when paused), reduced by pure functions in `src/lib/modules/timer.ts` and committed by the store in `timer.svelte.ts`.

## Why this shape

State is wall-clock based: `endsAt` is an absolute time, so a reload or sleep resumes correctly. The reducer is pure and tested; the store only persists and schedules the done callback.

## Shape

- Persistence key `wisp.timer`: `apps/desktop/src/lib/modules/timer.ts:3`, written in `commit()` at `apps/desktop/src/lib/modules/timer.svelte.ts:48`.
- Limits: `UNDO_MS` 5000 (`apps/desktop/src/lib/modules/timer.ts:4`), `MIN_DURATION_MS` 1000 (`:6`), `MAX_DURATION_MS` 3 h (`:7`), `DONE_FRESH_MS` 10 min (`:8`), `doneIsFresh` (`:10-12`).
- Parse with fallback to preset: `parseTimer` `apps/desktop/src/lib/modules/timer.ts:54-68`. Status derivation: `apps/desktop/src/lib/modules/timer.ts:70-75`.
- Reducer `reduceTimer` `apps/desktop/src/lib/modules/timer.ts:156-178`; `add5` on a ready timer also changes the preset (`:115-121`).
- Store load/commit: `apps/desktop/src/lib/modules/timer.svelte.ts:16-25`, `:39-64`. Done timer scheduled at `:54-61`; listeners fire only if `doneIsFresh` (`:54-61`).
- `onTimerDone` subscription: `apps/desktop/src/lib/modules/timer.svelte.ts:31-34`.
- Store methods (`toggle`, `add5`, `setPreset`, `undo`): `apps/desktop/src/lib/modules/timer.svelte.ts:68-117`. `add5` (`:107`) and `setPreset` (`:116`) write `settings.timerPreset`.
- Glance wiring: `apps/desktop/src/lib/island/Island.svelte:460-465` subscribes and queues `"Timer done"` (`:461-462`).

## Connected to

- **owns:** the undo window (`undoTimer` from `apps/desktop/src/lib/modules/undo.ts`, shared).
- **owned-by:** [clock-page](clock-page.md) (timer stage at `apps/desktop/src/lib/pages/Clock.svelte:568`).
- **joins:** `island/Island.svelte` glance queue (`queueOrPlayGlance`); [pomodoro](pomodoro.md) reuses `doneIsFresh` (`apps/desktop/src/lib/modules/pomodoro.svelte.ts:17`).
- **looks-like-but-is-not:** [stopwatch](stopwatch.md) (count-up, no done event); [pomodoro](pomodoro.md) (phases, not one countdown).

## If you change this

- **Hits:** `timer.ts` and `tests/unit/lib/modules/timer.test.ts`; `timer.svelte.ts`; the `wisp.timer` key shape (existing saved values must still parse); `island/Island.svelte` done-glance text; `settings.timerPreset`; `pomodoro.svelte.ts` (shares `doneIsFresh`).
- **Does not hit:** `DONE_FRESH_MS` is not a UI string; a stale done timer is dropped silently, not glanced.

## See

- Source: `apps/desktop/src/lib/modules/timer.ts`, `apps/desktop/src/lib/modules/timer.svelte.ts`
- Rules: `apps/desktop/AGENTS.md`, `MANIFESTO.md` (reversible by default)
