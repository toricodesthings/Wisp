---
type: object
cluster: mascot
universe: live # live | leftover | ghost
status: verified
description: REACTIONS, one-shot emotion cues (open, music, weather, finance, wake) with durations
cites: [apps/desktop/src/lib/mascot/mood.ts, apps/desktop/src/lib/island/Island.svelte, apps/desktop/src/lib/pages/Weather.svelte, apps/desktop/src/lib/pages/Finance.svelte, apps/desktop/tests/unit/lib/mascot/mood.test.ts]
stamp: 4d0c68780e70
---

# Reactions (one-shot cues)

A reaction is a short emotion that plays once and then gives way to the mood. Each reaction function takes the time since its last related event and returns null when it should stay quiet.

## Why this shape

Repeats soften or vanish so a cue never feels canned (comment at `apps/desktop/src/lib/mascot/mood.ts:109`). Gaps are passed in, so the functions stay pure and testable.

## Shape

- `apps/desktop/src/lib/mascot/mood.ts:118-123` `open`: blush 2.4 s if no recent open or gap ≥ 120 s; content 0.8 s if gap ≥ 20 s; else null.
- `apps/desktop/src/lib/mascot/mood.ts:124-125` `music`: happy 1.5 s on start after 60 s quiet.
- `apps/desktop/src/lib/mascot/mood.ts:126-130` `pick` (weather day): suppressed under 4 s, or 20 s on the same day; snow → happy 1.2 s; sky codes ≤ 2 → content 0.8 s.
- `apps/desktop/src/lib/mascot/mood.ts:131-132` `weatherOpen`: happy 1.5 s on snow after 10 min.
- `apps/desktop/src/lib/mascot/mood.ts:133-138` `financePick`: by percent change: ≥ 5 happy, ≥ 1.5 delighted, ≥ 0.15 content, ≤ −5 surprised, ≤ −0.15 concerned; suppressed under 15 s for the same symbol.
- `apps/desktop/src/lib/mascot/mood.ts:139-140` `wake` (content 1.7 s) and `relief` (content 0.6 s).
- `apps/desktop/src/lib/island/Island.svelte:383-388` `cue`: sets `reaction`, clears it after `ms`; no-op when expressions are off (`:384`).
- `apps/desktop/src/lib/island/Island.svelte:625` a live reaction beats the held and shown mood.
- Callers: `apps/desktop/src/lib/island/Island.svelte:592` wake, `:594` relief, `:615` music, `:675` open, `:783` weatherOpen; `apps/desktop/src/lib/pages/Weather.svelte:64` pick; `apps/desktop/src/lib/pages/Finance.svelte:272` financePick.

## Connected to

- **owns:** none
- **owned-by:** `apps/desktop/src/lib/mascot/mood.ts` (definitions)
- **joins:** [mood](mood.md) (ladder beneath it); [emotions](emotions.md) for names; `world/weather` and `world/finance-page` (callers); `island/island-svelte` (cue owner).
- **looks-like-but-is-not:** [held-moods](held-moods.md): a held expression stays while a page is in its state; a reaction is one-shot and expires.

## If you change this

- **Hits:** `apps/desktop/src/lib/mascot/mood.ts` (`REACTIONS`); the callers above; `apps/desktop/tests/unit/lib/mascot/mood.test.ts`; `MANIFESTO.md` review, since reactions are user-visible motion.
- **Does not hit:** `held-moods` (separate functions); `mood()` (the ladder is untouched).

## See

- Source: `apps/desktop/src/lib/mascot/mood.ts`
- Rules: `apps/desktop/src/lib/mascot/AGENTS.md`
