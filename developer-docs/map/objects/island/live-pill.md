---
type: object
cluster: island
universe: live # live | leftover | ghost
status: verified
description: The Rest-state pill that widens to show a live timer, stopwatch or playing track
cites: [apps/desktop/src/lib/island/Live.svelte, apps/desktop/src/lib/island/Wings.svelte, apps/desktop/src/lib/island/appear.ts, apps/desktop/src/lib/island/peek.ts, apps/desktop/src/lib/island/Island.svelte, apps/desktop/tests/unit/lib/island/peek.test.ts, apps/desktop/src/lib/modules/waveform.svelte.ts]
stamp: 6a0a4dc1267d
---

# Live pill

When the island is at rest and a timer, pomodoro, stopwatch or music is live, the pill widens to fit its content and shows an icon on one side and a value on the other. Product word: "live activity".

## Why this shape

Rest must stay near-zero cost and say one thing. `live()` is a pure priority function, so the widen decision and its content are testable without the DOM. The bars are driven straight from the waveform store, not through Svelte state, so 5 bars update without re-rendering.

## Shape

- `live(input)` (`apps/desktop/src/lib/island/peek.ts:43-57`) returns `{ icon, text | null, tone, art? }` in priority: timer, pomodoro, stopwatch, playing media; `null` otherwise.
- Music shows cover art when available (`apps/desktop/src/lib/island/peek.ts:51`), else text `null`, which makes `Live.svelte` draw bars.
- `apps/desktop/src/lib/island/Island.svelte:493` computes `liveData` only when `islandState === "rest"` and `settings.live` is on; the target is `wingsSize(liveWing)` when it is set (`apps/desktop/src/lib/island/Island.svelte:498`).
- `Live.svelte`: an icon or 28 px art on one side, a figure or five `<i>` bars on the other, both laid out by `Wings.svelte` (shared with Peek).
- Bars: `liveBars` subscribes to `waveform.subscribe` and writes `--b0..--b4` from `frame.bands5` (`apps/desktop/src/lib/island/Live.svelte:9-16`); the attachment returns what `subscribe` returns (`apps/desktop/src/lib/island/Live.svelte:10`).
- Animation: `Wings.svelte` fades in and out through `appear.ts`; Calm and reduced motion drop both.
- Tests: `apps/desktop/tests/unit/lib/island/peek.test.ts:54` (priority: timer, stopwatch, music, nothing).

## Connected to

- **owns:** nothing.
- **owned-by:** [island-shell](island-shell.md).
- **joins:** `music/waveform` store (`apps/desktop/src/lib/modules/waveform.svelte.ts`), `music/media` (session and cover), [morph-springs](morph-springs.md) (pill width), [peek-preview](peek-preview.md) (same priority family, different output).
- **looks-like-but-is-not:** [peek-preview](peek-preview.md). Live is the at-rest pill; Peek is the hover preview.

## If you change this

- **Hits:** `peek.ts` `live`; `Live.svelte`; `Island.svelte` `liveData` and target; `apps/desktop/tests/unit/lib/island/peek.test.ts`; `settings.live` toggle users.
- **Does not hit:** `peekRight` (the hover text) unless the priority is meant to match.

## See

- Source: `apps/desktop/src/lib/island/Live.svelte`, `apps/desktop/src/lib/island/peek.ts`
- Rules: `apps/desktop/AGENTS.md`
