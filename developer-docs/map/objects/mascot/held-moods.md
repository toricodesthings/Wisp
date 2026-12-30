---
type: object
cluster: mascot
universe: live # live | leftover | ghost
status: verified
description: Page-held expressions (finance, system, sky scrub, music hover, account) and how Island holds them
cites: [apps/desktop/src/lib/mascot/mood.ts, apps/desktop/src/lib/island/Island.svelte, apps/desktop/src/lib/pages/Finance.svelte, apps/desktop/src/lib/pages/System.svelte, apps/desktop/src/lib/pages/Weather.svelte, apps/desktop/src/lib/pages/Music.svelte, apps/desktop/tests/unit/lib/mascot/mood.test.ts, apps/desktop/tests/unit/lib/modules/system.test.ts, apps/desktop/src/lib/pages/Profile.svelte]
stamp: 59c6a68e7cfc
---

# Held moods (page expressions)

While a page is in a given state, it reports an emotion and the island holds it. These are the expressions tied to a state, not an event.

## Why this shape

Each page owns its own mapping in `mood.ts` and reports it through `onfeel`. Island holds the value with a short dwell so brief flickers do not show.

## Shape

- `apps/desktop/src/lib/mascot/mood.ts:68-75` `skyMood`: night → drowsy; sunrise → waking; snow → happy; codes 66, 67 and ≥ 95 → puzzled; code ≤ 2 → content; else null. Used by the Weather scrub (`apps/desktop/src/lib/pages/Weather.svelte:74`).
- `apps/desktop/src/lib/mascot/mood.ts:77-83` `sentimentMood` (0 = extreme fear, 100 = extreme greed): < 25 concerned, < 45 puzzled, ≤ 55 curious, < 75 content, else delighted.
- `apps/desktop/src/lib/mascot/mood.ts:85-95` `financeMood`: offline → confused; unavailable → puzzled; searching or never fetched → thinking; stale → drowsy; slow → thinking; sentiment view → sentimentMood (or thinking until ready); else null. Called at `apps/desktop/src/lib/pages/Finance.svelte:243`.
- `apps/desktop/src/lib/mascot/mood.ts:97-106` `systemMood`: a consent sheet wins (`SHEET_MOOD` at `:97`: ask → curious, waiting → thinking, declined/error → content); else hot or speed-testing → focused. Called at `apps/desktop/src/lib/pages/System.svelte:91`.
- `apps/desktop/src/lib/mascot/mood.ts:108-121` `accountMood`: signed in → content (offline → drowsy); waiting → thinking; failed → concerned; ended → puzzled; signed out → curious; unavailable → null. Used by `apps/desktop/src/lib/pages/Profile.svelte`.
- `apps/desktop/src/lib/pages/Music.svelte:182-183` reports its held emotion through `onfeel` (set and cleared by its effect; the trigger is not read in this card).
- `apps/desktop/src/lib/island/Island.svelte:392-402` `feel`: sets `heldEmotion` after `HELD_DWELL_MS` 250 ms (`apps/desktop/src/lib/island/Island.svelte:141`) unless the value is null or the hold has elapsed.
- `apps/desktop/src/lib/island/Island.svelte:627` held emotion applies only when expressions are on and no reaction is live.

## Connected to

- **owns:** none
- **owned-by:** each page in `apps/desktop/src/lib/pages/`
- **joins:** [reactions](reactions.md) (outranks held); [mood](mood.md) (held is below the ladder's result only in precedence, see `apps/desktop/src/lib/island/Island.svelte:627`); `world/finance-page`, `machine/system-page`, `world/weather`, `music/music-page` (callers, cross-cluster).
- **looks-like-but-is-not:** [reactions](reactions.md), which are one-shots with a duration.

## If you change this

- **Hits:** `apps/desktop/src/lib/mascot/mood.ts` (the five functions); the page that calls each; `apps/desktop/tests/unit/lib/mascot/mood.test.ts`; `apps/desktop/tests/unit/lib/modules/system.test.ts:20` for `systemMood`; `apps/desktop/src/lib/island/Island.svelte:392-402` if dwell changes.
- **Does not hit:** `mood()` ladder; `rig.ts` names (unless a new name is added, see [emotions](emotions.md)).

## See

- Source: `apps/desktop/src/lib/mascot/mood.ts`
- Rules: `apps/desktop/src/lib/mascot/AGENTS.md`
