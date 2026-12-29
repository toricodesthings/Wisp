---
type: object
cluster: mascot
universe: live # live | leftover | ghost
status: verified
description: The named expressions (EMOTIONS table), transitional stops, hold times and idle poses
cites: [apps/desktop/src/lib/mascot/rig.ts, apps/desktop/src/lib/mascot/wisp.ts, apps/desktop/src/lib/mascot/mood.ts, apps/desktop/tests/unit/lib/mascot/rig.test.ts, apps/desktop/src/lib/pages/Customize.svelte, apps/desktop/tests/e2e/callback-eyes.test.ts, developer-docs/design/mascot/final/rig.js]
stamp: 5efa90dd40ab
---

# Emotions

An emotion is a named partial pose: it lists only the params it changes, and everything else is Neutral (or the user's resting face).

## Why this shape

Expressions are data, so adding one is a table row. Transitional emotions exist so the wisp passes through a believable in-between pose (for example waking before awake) instead of snapping.

## Shape

- `apps/desktop/src/lib/mascot/rig.ts:17` `EmotionName` union: 15 names (neutral, happy, delighted, blush, surprised, curious, thinking, focused, concerned, confused, asleep, content, drowsy, waking, puzzled).
- `apps/desktop/src/lib/mascot/rig.ts:18` `Emotion` type: `label`, `transitional`, `hold` (ms the stop lingers), `params`, `idle` (alternate poses).
- `apps/desktop/src/lib/mascot/rig.ts:29-46` EMOTIONS table. `apps/desktop/src/lib/mascot/rig.ts:31` neutral is `{}`. `apps/desktop/src/lib/mascot/rig.ts:29` comment: each emotion only overrides Neutral.
- Transitional with hold: content `apps/desktop/src/lib/mascot/rig.ts:44` (160 ms), drowsy `apps/desktop/src/lib/mascot/rig.ts:45` (900), waking `apps/desktop/src/lib/mascot/rig.ts:46` (480), puzzled `apps/desktop/src/lib/mascot/rig.ts:47` (380).
- Idle poses: thinking `apps/desktop/src/lib/mascot/rig.ts:38-39` alternates two poses while it holds; `apps/desktop/src/lib/mascot/wisp.ts:249-263` times the swap at 1.8 to 3.2 s and only when not calm.
- `apps/desktop/src/lib/mascot/rig.ts:48-61` `route`: waking before leaving asleep; drowsy before asleep; puzzled before confused; content before happy.
- `apps/desktop/src/lib/mascot/wisp.ts:171-194` adds each stop's `hold` to the walk timing.

## Connected to

- **owns:** none
- **owned-by:** [rig](rig.md) (table lives there)
- **joins:** [wisp-instance](wisp-instance.md) walks the route; [mood](mood.md), [reactions](reactions.md) and [held-moods](held-moods.md) choose names; `ui/customize` lists labels (`apps/desktop/src/lib/pages/Customize.svelte:78`).
- **looks-like-but-is-not:** a mood is a choice of emotion (see [mood](mood.md)); the emotion is what is drawn.

## If you change this

- **Hits:** `developer-docs/design/mascot/final/rig.js` EMOTIONS first, then `apps/desktop/src/lib/mascot/rig.ts:29-46`; `apps/desktop/src/lib/mascot/rig.ts:48-61` if a new transitional stop is needed; `apps/desktop/tests/unit/lib/mascot/rig.test.ts:21` (range), `:71` (routes); `apps/desktop/tests/e2e/callback-eyes.test.ts` if happy or neutral changes; `developer-docs/design/mascot/final/rig.md` table.
- **Does not hit:** `wisp-instance` (generic; it reads whatever table it is given); the Customize label list (it reads the table).

## See

- Source: `apps/desktop/src/lib/mascot/rig.ts`
- Rules: `apps/desktop/src/lib/mascot/AGENTS.md`
