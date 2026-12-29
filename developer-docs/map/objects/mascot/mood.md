---
type: object
cluster: mascot
universe: live # live | leftover | ghost
status: verified
description: mood(), the priority ladder that picks the resting emotion from live inputs, plus sleep thresholds and typing holds
cites: [apps/desktop/src/lib/mascot/mood.ts, apps/desktop/src/lib/island/Island.svelte, apps/desktop/src/lib/platform/window.ts, apps/desktop/src-tauri/src/island.rs, apps/desktop/tests/unit/lib/mascot/mood.test.ts]
stamp: bd61fb09b7aa
---

# Mood (resting emotion)

`mood(input)` maps the island's live state to one emotion name. Island builds the input each render and settles the result after a short dwell.

## Why this shape

One pure function with an explicit order means the priority is readable in one place: a glance beats a timer, a timer beats sleep, and typing beats loading. Pure logic lives in `mood.ts` so it is tested without the DOM.

## Shape

- `apps/desktop/src/lib/mascot/mood.ts:8-18` `MoodInput`: expressions, glance, night, idleS, sleepWhenIdle, timer, pomodoro phase, stopwatch, playing, loadingMs, desktopTyping.
- `apps/desktop/src/lib/mascot/mood.ts:60-66` `mood()` ladder, in order: expressions off → neutral (`:61`); glance → happy (`:62`); timer running or pomodoro focus → focused (`:63`); break → content (`:64`); idle past the sleep thresholds → asleep, then drowsy (`:47-52`); desktop typing → focused (`:55`); loading ≥ 1 s → confused, or thinking past 8 s (`:56`); stopwatch → focused (`:57`); else neutral.
- `apps/desktop/src/lib/mascot/mood.ts:37-40` `isNight` (23:00 to 06:00). `apps/desktop/src/lib/mascot/mood.ts:42-45` `sleepAt`: night 60 s drowsy and 300 s asleep, day 180 s and 480 s; both doubled while music plays.
- `apps/desktop/src/lib/mascot/mood.ts:5-6` TYPING_HOLD_MS 1600 (typing in the island) and DESKTOP_TYPING_HOLD_MS 2500.
- `apps/desktop/src/lib/island/Island.svelte:565-582` builds `MoodInput`; idle seconds are zeroed while open (`:569`).
- `apps/desktop/src/lib/island/Island.svelte:544` idle poll: 5 s once drowsy, else 60 s; `apps/desktop/src/lib/island/Island.svelte:546-562` `pollIdle`.
- `apps/desktop/src/lib/island/Island.svelte:597-611` `settleMood`: a new mood waits `MOOD_DWELL_MS` (600 ms, `apps/desktop/src/lib/island/Island.svelte:135`) before it shows.
- `apps/desktop/src/lib/island/Island.svelte:621-626` `emotion` precedence: preview, then settings "content", then in-island typing → thinking (`:624`), then reaction, then held, then shown mood.
- `apps/desktop/src-tauri/src/island.rs:355-373` watches keyboard activity outside Wisp and emits `desktop-typing` with no keys; `apps/desktop/src/lib/platform/window.ts:60-71` wraps it; `apps/desktop/src/lib/island/Island.svelte:350-357` sets `desktopTyping`; `apps/desktop/src/lib/island/Island.svelte:370-377` handles typing inside the open island.

## Connected to

- **owns:** none
- **owned-by:** `apps/desktop/src/lib/island/Island.svelte` (builds input, settles, derives emotion)
- **joins:** [reactions](reactions.md) and [held-moods](held-moods.md) (other sources of emotion); `world/timers` and `world/weather` state; `music/media-session` (playing); `platform/window-bridge` (`desktop-typing`).
- **looks-like-but-is-not:** `skyMood` in the same file, which picks the Weather hour's mood and is not part of the ladder.

## If you change this

- **Hits:** `apps/desktop/src/lib/mascot/mood.ts` (`mood`, `isNight`, `sleepAt`, holds); `apps/desktop/src/lib/island/Island.svelte:543-560` (the only place the input is built) and `:621-626`; `apps/desktop/tests/unit/lib/mascot/mood.test.ts`; `apps/desktop/src-tauri/src/island.rs:355-373` if typing semantics change; `CHANGELOG.md` if the user sees it (AGENTS rule).
- **Does not hit:** `rig.ts` (names only); `wisp.ts` (draws whatever name arrives); the cursor stream.

## See

- Source: `apps/desktop/src/lib/mascot/mood.ts`
- Rules: `apps/desktop/src/lib/mascot/AGENTS.md`, `MANIFESTO.md` (the wisp)
