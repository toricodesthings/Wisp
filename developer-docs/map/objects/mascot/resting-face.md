---
type: object
cluster: mascot
universe: live # live | leftover | ghost
status: verified
description: face.ts, the user's resting-face overrides (settings.face) drawn beneath every emotion
cites: [apps/desktop/src/lib/mascot/face.ts, apps/desktop/src/lib/mascot/wisp.ts, apps/desktop/src/lib/settings.ts, apps/desktop/src/lib/pages/Customize.svelte, apps/desktop/tests/unit/lib/settings.test.ts, apps/desktop/src/lib/island/Island.svelte]
stamp: 105b7ab2d9cd
---

# Resting face (face.ts)

The user's sliders in Customize, stored as `settings.face`, are a sparse param map. It is passed to the wisp as `base`, and every emotion is drawn on top of it.

## Why this shape

A face is an override map, so an untouched face is `{}` and the defaults stay Neutral. Only params Neutral already holds are offered (the file comment at `apps/desktop/src/lib/mascot/face.ts:5` says so), so no slider can break an emotion's silhouette.

## Shape

- `apps/desktop/src/lib/mascot/face.ts:6-41` FACE: four groups, Eyes (open, pupil, spark, glow), Lids (tilt, arch, lower lid, smile), Brows (height, tilt, arch, skew), Head (tilt, attention/`track`).
- `apps/desktop/src/lib/mascot/face.ts:43` KEYS set; `apps/desktop/src/lib/mascot/face.ts:55-64` `parseFace`: drops unknown keys and non-numbers, clamps to RANGES. It is the validation for the stored value (`apps/desktop/src/lib/settings.ts:131`).
- `apps/desktop/src/lib/mascot/face.ts:45` `faceStep` (1 % of range); `apps/desktop/src/lib/mascot/face.ts:47` `faceValue`.
- `apps/desktop/src/lib/mascot/face.ts:50-53` `withFace`: a value within half a step of Neutral removes the override.
- `apps/desktop/src/lib/mascot/face.ts:66` `pose(face, params)` = NEUTRAL, then face, then params. `apps/desktop/src/lib/mascot/wisp.ts:85`, `:157`, `:232`, `:288` read it.
- `apps/desktop/src/lib/pages/Customize.svelte:30` resets to `{}`; `apps/desktop/src/lib/pages/Customize.svelte:106-119` renders the sliders with `withFace`.

## Connected to

- **owns:** none
- **owned-by:** `apps/desktop/src/lib/settings.ts:131` (persisted field `face`)
- **joins:** [wisp-component](wisp-component.md) (`base` prop, `apps/desktop/src/lib/island/Island.svelte:902`); [wisp-instance](wisp-instance.md)
- **looks-like-but-is-not:** [emotions](emotions.md): a face is a user's constant base; an emotion is a transient pose drawn over it.

## If you change this

- **Hits:** `apps/desktop/src/lib/mascot/face.ts` (FACE, parseFace); `apps/desktop/src/lib/settings.ts:131` (persisted shape); `apps/desktop/src/lib/pages/Customize.svelte` (sliders reads FACE automatically); `apps/desktop/tests/unit/lib/settings.test.ts:126`; `rig.ts` RANGES if a param gets a new range.
- **Does not hit:** `wisp.ts` drawing or springs (they read `pose()` generically).

## See

- Source: `apps/desktop/src/lib/mascot/face.ts`
- Rules: `apps/desktop/src/lib/mascot/AGENTS.md`
