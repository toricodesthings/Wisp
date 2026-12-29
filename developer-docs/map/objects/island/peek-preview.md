---
type: object
cluster: island
universe: live # live | leftover | ghost
status: verified
description: The hover preview in the Peek state: clock on the left, one right-hand fact from peekRight
cites: [apps/desktop/src/lib/island/Peek.svelte, apps/desktop/src/lib/island/peek.ts, apps/desktop/src/lib/island/Island.svelte, apps/desktop/src/lib/island/notch.ts, apps/desktop/tests/unit/lib/island/peek.test.ts]
stamp: 7ddf1f2e27d0
---

# Peek preview

Hovering the rest pill shows a preview: the current time on the left and one fact on the right, chosen by priority. Leaving the island dismisses it.

## Why this shape

Peek answers "what is happening right now" in one read (manifesto law 1). The right-hand choice is a pure function (`peekRight`), so the priority is pinned by a test instead of by layout.

## Shape

- `peekRight(input)` (`apps/desktop/src/lib/island/peek.ts:34-39`): timer, then pomodoro, stopwatch, playing track (marquee), weather temperature, then short date.
- `Peek.svelte` (`:15-25`): time from `parts(now, ..., settings.clockFormat)`, a centre gap, and the right fact; a track uses `Marquee` (`:20-21`), others use `display figure` (`:23`).
- Mounting: `apps/desktop/src/lib/island/Island.svelte:914-915` renders Peek when `islandState === "peek" && peekData`; `peekData` is `peekRight(activity)` (`apps/desktop/src/lib/island/Island.svelte:638`).
- Entry: pointer enter starts a 120 ms timer then dispatches `hover` (`apps/desktop/src/lib/island/Island.svelte:713-718`, delay `:130`).
- Exit: `onLeaveIsland` dispatches `leave` only when in peek (`apps/desktop/src/lib/island/Island.svelte:741-744`).
- Layout: `.peek` declares `height: 48px` (`apps/desktop/src/lib/island/Peek.svelte:30`) while the state's target height is `PEEK.height` 44 (`apps/desktop/src/lib/island/notch.ts:6`); the glass has `overflow: hidden` (`apps/desktop/src/lib/island/Island.svelte:874`). The two numbers differ; check before relying on either.
- Tests: `apps/desktop/tests/unit/lib/island/peek.test.ts:7-` (priority).

## Connected to

- **owns:** nothing.
- **owned-by:** [island-shell](island-shell.md).
- **joins:** [island-state-machine](island-state-machine.md) (`hover`, `leave`), [notch-sizes](notch-sizes.md) (`PEEK`), `music/media`, `world/weather`, `world/timers` (pomodoro, stopwatch, timer stores).
- **looks-like-but-is-not:** [live-pill](live-pill.md), the at-rest pill, same data, different surface and priority.

## If you change this

- **Hits:** `peek.ts` `peekRight`; `Peek.svelte`; `Island.svelte` hover timer and `peekData`; `apps/desktop/tests/unit/lib/island/peek.test.ts`.
- **Does not hit:** `live()`; the Rust side.

## See

- Source: `apps/desktop/src/lib/island/Peek.svelte`
- Rules: `apps/desktop/AGENTS.md`
