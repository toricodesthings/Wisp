---
type: process
status: verified
description: A timer or pomodoro phase reaches its end while Wisp is open and becomes an island glance
consumes: [../objects/world/timer.md, ../objects/world/pomodoro.md]
produces: [../objects/world/timer.md, ../objects/world/pomodoro.md]
cites: [apps/desktop/src/lib/modules/timer.svelte.ts, apps/desktop/src/lib/modules/pomodoro.svelte.ts, apps/desktop/src/lib/island/Island.svelte, apps/desktop/src/lib/modules/timer.ts, apps/desktop/src/lib/modules/pomodoro.ts, apps/desktop/tests/unit/lib/modules/timer.test.ts, apps/desktop/tests/unit/lib/modules/pomodoro.test.ts]
cluster: world
stamp: dc5e966693c0
---

# Timer done → glance

A countdown or a pomodoro phase that ends while the app is running calls its stored listeners, and the Island queues one glance for it. Nothing here opens the island; the glance is the only thing that speaks up.

## Input → Movement → Output

A timer's `endsAt` (or a pomodoro phase's `endsAt`) passes. The store's timeout checks freshness, advances state, and calls each registered listener. The Island turns the payload into a short glance note and queues or plays it.

## Why this shape

Freshness is checked before the callback (`doneIsFresh`, 10 min). A timer or phase that ended more than 10 min before the next launch is not fresh, so it does not glance.

## Steps

1. Store schedules the end: `apps/desktop/src/lib/modules/timer.svelte.ts:54-61`; pomodoro `apps/desktop/src/lib/modules/pomodoro.svelte.ts:60-68`.
2. Freshness and advance: `apps/desktop/src/lib/modules/timer.svelte.ts:56-57`; `apps/desktop/src/lib/modules/pomodoro.svelte.ts:63-64`.
3. Listeners fire only if fresh: `apps/desktop/src/lib/modules/timer.svelte.ts:58`; `apps/desktop/src/lib/modules/pomodoro.svelte.ts:65`.
4. Island subscribes once and unsubscribes on teardown: `apps/desktop/src/lib/island/Island.svelte:454-459`.
5. Payload becomes a note: `"Timer done"` with minutes at `apps/desktop/src/lib/island/Island.svelte:455-456`; pomodoro uses `pomodoroGlance` at `:433`.
6. Queue or play, but only when the island is at rest and not hidden by fullscreen: `apps/desktop/src/lib/island/Island.svelte:425-429` (`queueOrPlayGlance`).

## If you change this

- **Hits:** the freshness window (`DONE_FRESH_MS` in `timer.ts`) affects both paths; the glance text in `Island.svelte`; `tests/unit/lib/modules/timer.test.ts`, `tests/unit/lib/modules/pomodoro.test.ts`.
- **Does not hit:** `tick.svelte.ts` (display only; it does not trigger the glance).

## See

- Objects: [timer](../objects/world/timer.md), [pomodoro](../objects/world/pomodoro.md); the glance queue is `queueOrPlayGlance` in `apps/desktop/src/lib/island/Island.svelte`.
- Source: `apps/desktop/src/lib/island/Island.svelte`
