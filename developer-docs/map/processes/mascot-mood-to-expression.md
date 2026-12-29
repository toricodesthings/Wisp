---
type: process
status: verified
description: Island state becomes a mood, is held for a dwell, and the wisp springs into the emotion
consumes: [../objects/mascot/mood.md, ../objects/mascot/reactions.md, ../objects/mascot/held-moods.md, ../objects/mascot/emotions.md, ../objects/mascot/wisp-component.md]
produces: [../objects/mascot/wisp-instance.md, ../objects/mascot/rig.md]
cites: [apps/desktop/src/lib/island/Island.svelte, apps/desktop/src/lib/mascot/mood.ts, apps/desktop/src/lib/mascot/Wisp.svelte, apps/desktop/src/lib/mascot/wisp.ts, apps/desktop/src/lib/mascot/rig.ts, apps/desktop/tests/unit/lib/mascot/rig.test.ts, apps/desktop/tests/unit/lib/mascot/mood.test.ts]
stamp: 29db3463392f
---

# Mood to expression

A live change (timer, idle, music, weather, typing) is folded into one emotion name, which the wisp animates toward over springs.

## Input → Movement → Output

Island gathers state into `MoodInput` and runs `mood()`, then holds the result for 600 ms. Reactions and held page moods can override it, and `emotion` is passed to `Wisp.svelte`. `setEmotion` walks the route's transitional stops and sets spring targets, and each frame draws the SVG.

## Why this shape

The dwell stops a 1-second flicker from showing. Routing through stops (waking, drowsy, puzzled, content) keeps transitions believable; without it, asleep would snap to awake. Springs mean an interrupted expression eases from where the eyes are now.

## Steps

1. Inputs built: `apps/desktop/src/lib/island/Island.svelte:557-574`.
2. Ladder: `apps/desktop/src/lib/mascot/mood.ts:60-66`.
3. Dwell: `apps/desktop/src/lib/island/Island.svelte:589-603` (600 ms at `:134`).
4. Precedence: `apps/desktop/src/lib/island/Island.svelte:613-618` (preview, settings, typing, reaction, held, shown).
5. Pass down: `apps/desktop/src/lib/mascot/Wisp.svelte:57-59` `express` attachment.
6. Walk: `apps/desktop/src/lib/mascot/wisp.ts:171-194` `setEmotion`, route from `apps/desktop/src/lib/mascot/rig.ts:54-61`, hold from `apps/desktop/src/lib/mascot/wisp.ts:190`.
7. Targets: `apps/desktop/src/lib/mascot/wisp.ts:154-169` `target`, with group delays `apps/desktop/src/lib/mascot/wisp.ts:43-47`.
8. Frame: `apps/desktop/src/lib/mascot/wisp.ts:353-367` `tick` springs with `step` (`apps/desktop/src/lib/mascot/wisp.ts:50-61`); `apps/desktop/src/lib/mascot/wisp.ts:313-323` `draw` patches SVG (`:300-311`) via `render` (`apps/desktop/src/lib/mascot/rig.ts:448`).

## If you change this

- **Hits:** `apps/desktop/src/lib/island/Island.svelte:557-574` and `:589-618` (inputs and precedence); `mood.ts`; `wisp.ts` route walk or springs; `apps/desktop/tests/unit/lib/mascot/mood.test.ts`, `apps/desktop/tests/unit/lib/mascot/rig.test.ts`.
- **Does not hit:** the cursor stream (it sets gaze, not emotion); the reference rig (names and params are unchanged).

## See

- Objects: [mood](../objects/mascot/mood.md), [reactions](../objects/mascot/reactions.md), [held-moods](../objects/mascot/held-moods.md), [emotions](../objects/mascot/emotions.md), [wisp-component](../objects/mascot/wisp-component.md), [wisp-instance](../objects/mascot/wisp-instance.md), [rig](../objects/mascot/rig.md)
- Source: `apps/desktop/src/lib/island/Island.svelte`
