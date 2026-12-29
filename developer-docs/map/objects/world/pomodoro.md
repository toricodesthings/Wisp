---
type: object
cluster: world
universe: live # live | leftover | ghost
status: verified
description: Focus/break cycle with presets and a phase-done event that becomes an island glance
cites: [apps/desktop/src/lib/modules/pomodoro.ts, apps/desktop/src/lib/modules/pomodoro.svelte.ts, apps/desktop/tests/unit/lib/modules/pomodoro.test.ts, apps/desktop/src/lib/island/Island.svelte, apps/desktop/src/lib/pages/Clock.svelte, apps/desktop/src/lib/modules/timer.ts, apps/desktop/src/lib/modules/undo.ts, apps/desktop/src/lib/island/peek.ts, apps/desktop/src/lib/ui/LanternChain.svelte, apps/desktop/src/lib/modules/clock.ts]
stamp: 23792996c9d9
---

# Pomodoro

A cadence (focus, short break, long break, rounds) walked phase by phase. Pure logic is in `src/lib/modules/pomodoro.ts`; the store `pomodoro.svelte.ts` persists it and schedules each phase end.

## Why this shape

Each phase end is an absolute `endsAt`, the same wall-clock design as the [timer](timer.md). A phase finishing while the app is open fires a listener, which the Island turns into a glance; the phase itself advances on the store's own timeout.

## Shape

- Persistence key `wisp.pomodoro`: `apps/desktop/src/lib/modules/pomodoro.ts:5`, read at `apps/desktop/src/lib/modules/pomodoro.svelte.ts:22`, written in `save()` at `:40-50`.
- Presets 25/5, 50/10, 90/20 (`apps/desktop/src/lib/modules/pomodoro.ts:23-27`); default cadence `:29-34`; `sanitizeCadence` `:78`.
- `completionEvent` builds the done payload (finished phase, next phase, minutes): `apps/desktop/src/lib/modules/pomodoro.ts:189-199`.
- `enterNext` decides whether the next phase auto-starts: `apps/desktop/src/lib/modules/pomodoro.ts:201-214`.
- `skip` reducer case: `apps/desktop/src/lib/modules/pomodoro.ts:230-236`. Reducer `reducePomodoro` starts at `:262`.
- Store: `save()` writes the snapshot, schedules the phase timeout, and fires listeners only when `doneIsFresh` (`apps/desktop/src/lib/modules/pomodoro.svelte.ts:40-50`, fresh check `:63`).
- Listener registry `onPomodoroDone`: `apps/desktop/src/lib/modules/pomodoro.svelte.ts:32-35`.
- Public object (`toggle`, `skip`, `setCadence`, `undo`): `apps/desktop/src/lib/modules/pomodoro.svelte.ts:75-105`.
- Glance: `apps/desktop/src/lib/island/Island.svelte:431` (`pomodoroGlance`) and subscription at `:457`.

## Connected to

- **owns:** the cadence and the undo window (`undoTimer` in `apps/desktop/src/lib/modules/undo.ts`).
- **owned-by:** [clock-page](clock-page.md) (pomodoro stage at `apps/desktop/src/lib/pages/Clock.svelte:665`; `pomodoro.toggle()` at `:769`).
- **joins:** `island/Island.svelte` glance queue (`queueOrPlayGlance`); `ui/LanternChain.svelte` draws the chain from `chainGeometry` (`apps/desktop/src/lib/modules/pomodoro.ts:338`); `island/peek.ts` reads the phase.
- **looks-like-but-is-not:** [timer](timer.md) (one countdown, no phases); `modules/clock.ts` (imported by `pomodoro.ts` for `TRACK_H`, not a pomodoro concept).

## If you change this

- **Hits:** `pomodoro.ts` and `tests/unit/lib/modules/pomodoro.test.ts`; `pomodoro.svelte.ts`; the `wisp.pomodoro` shape; `pomodoroGlance` text in `island/Island.svelte`; `island/peek.ts`; `ui/LanternChain.svelte` (phase colours and chain geometry).
- **Does not hit:** `timer.ts` is only read for `doneIsFresh`, `UNDO_MS` and `status`. Changing the countdown reducer does not change pomodoro phases.

## See

- Source: `apps/desktop/src/lib/modules/pomodoro.ts`, `apps/desktop/src/lib/modules/pomodoro.svelte.ts`
- Rules: `apps/desktop/AGENTS.md`, `MANIFESTO.md` (one-glance)
