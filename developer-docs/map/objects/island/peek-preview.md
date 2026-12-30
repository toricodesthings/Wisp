---
type: object
cluster: island
universe: live # live | leftover | ghost
status: verified
description: The hover preview in the Peek state: clock on the left, one right-hand fact from peekRight
cites: [apps/desktop/src/lib/island/Peek.svelte, apps/desktop/src/lib/island/Wings.svelte, apps/desktop/src/lib/island/appear.ts, apps/desktop/src/lib/island/peek.ts, apps/desktop/src/lib/island/Island.svelte, apps/desktop/src/lib/island/notch.ts, apps/desktop/tests/unit/lib/island/peek.test.ts, apps/desktop/src/lib/modules/weather.ts]
stamp: ae3378a3e42a
---

# Peek preview

Hovering the rest pill shows a preview: the current time on the left and one fact on the right, chosen by priority. Leaving the island dismisses it.

## Why this shape

Peek answers "what is happening right now" in one read (manifesto law 1). The right-hand choice is a pure function (`peekRight`), so the priority is pinned by a test instead of by layout.

## Shape

- `peekRight(input)` (`apps/desktop/src/lib/island/peek.ts:38-43`): timer, then pomodoro, stopwatch, playing track (marquee), weather glyph and temperature, then short date. The glyph is `skyGlyph` (`apps/desktop/src/lib/modules/weather.ts:247-254`): no sun after dark.
- `Peek.svelte`: the time without am/pm and the fact, one in each side of `Wings.svelte`; a track uses `Marquee` capped at 80 px.
- `Wings.svelte` gives both sides the width of the wider one, centres their content, and reports that width through `onwing`; the island sizes itself with `wingsSize`. Fades come from `appear.ts`.
- Mounting: `apps/desktop/src/lib/island/Island.svelte:913-914` renders Peek when `islandState === "peek" && peekData`; `peekData` is `peekRight(activity)` (`apps/desktop/src/lib/island/Island.svelte:640`).
- Entry: pointer enter starts a 120 ms timer then dispatches `hover` (`apps/desktop/src/lib/island/Island.svelte:714-719`, delay `:134`).
- Exit: `onLeaveIsland` dispatches `leave` only when in peek (`apps/desktop/src/lib/island/Island.svelte:742-745`).
- Tests: `apps/desktop/tests/unit/lib/island/peek.test.ts:7-` (priority).

## Connected to

- **owns:** nothing.
- **owned-by:** [island-shell](island-shell.md).
- **joins:** [island-state-machine](island-state-machine.md) (`hover`, `leave`), [notch-sizes](notch-sizes.md) (`wingsSize`), `music/media`, `world/weather`, `world/timers` (pomodoro, stopwatch, timer stores).
- **looks-like-but-is-not:** [live-pill](live-pill.md), the at-rest pill, same data, different surface and priority.

## If you change this

- **Hits:** `peek.ts` `peekRight`; `Peek.svelte`; `Island.svelte` hover timer and `peekData`; `apps/desktop/tests/unit/lib/island/peek.test.ts`.
- **Does not hit:** `live()`; the Rust side.

## See

- Source: `apps/desktop/src/lib/island/Peek.svelte`
- Rules: `apps/desktop/AGENTS.md`
