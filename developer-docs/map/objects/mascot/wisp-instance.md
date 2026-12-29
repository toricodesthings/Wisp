---
type: object
cluster: mascot
universe: live # live | leftover | ghost
status: verified
description: createWisp, the stateful animator: springs, route walk, blink, idle, perk, in-place SVG patching
cites: [apps/desktop/src/lib/mascot/wisp.ts, apps/desktop/src/lib/mascot/rig.ts, apps/desktop/src/lib/mascot/face.ts, apps/desktop/tests/unit/lib/mascot/rig.test.ts, apps/desktop/src/lib/island/Island.svelte]
stamp: 6727d7ebeddc
---

# Wisp instance (createWisp)

`createWisp(el, options)` mounts one wisp into a DOM element and returns `setEmotion`, `blink`, `perk`, `look`, `set` and `destroy`. Every frame it springs each param toward its target and redraws the SVG.

## Why this shape

The SVG tree is kept and only its attributes are patched in place: `patchValues` (`apps/desktop/src/lib/mascot/wisp.ts:23-31`) compares the markup split on quotes, so a frame builds no second DOM tree. Motion is physical: springs, not timelines. Timers schedule the expression route and blinks; `requestAnimationFrame` runs only while something moves.

## Shape

- `apps/desktop/src/lib/mascot/wisp.ts:7-16` `WispOptions`; `apps/desktop/src/lib/mascot/wisp.ts:67-78` defaults (dark, lantern, full LOD, follow on, calm undefined).
- `apps/desktop/src/lib/mascot/wisp.ts:40-41` SNAP (response 0.2 s, ratio 0.88) for gaze; GLIDE (0.32 s, 0.93) for params. `apps/desktop/src/lib/mascot/wisp.ts:50-61` `step`: semi-implicit Euler, substepped at 1/120 s, snaps when within 1e-3.
- `apps/desktop/src/lib/mascot/wisp.ts:43-47` GROUPS: brows, head and gaze lead (delay 0); lids follow (40 ms); pupil, sparkle, glow follow last (80 ms). Applied in `apps/desktop/src/lib/mascot/wisp.ts:154-169` `target`.
- `apps/desktop/src/lib/mascot/wisp.ts:171-194` `setEmotion`: cancels queued timers, walks `route(current, name)` one stop at a time, adds a seam blink (`apps/desktop/src/lib/mascot/wisp.ts:192-193`).
- `apps/desktop/src/lib/mascot/wisp.ts:196-213` `retarget`: sets gaze targets from the pointer; see [eye-gaze](eye-gaze.md).
- `apps/desktop/src/lib/mascot/wisp.ts:216-250` blink: open 70 ms, hold 40, close 120; drowsy blinks slower (`apps/desktop/src/lib/mascot/wisp.ts:218`); scheduled every 2.6 to 6 s, 1.6 times longer while focused (`apps/desktop/src/lib/mascot/wisp.ts:241`); no blinks while `paused` or eyes shut (`apps/desktop/src/lib/mascot/wisp.ts:230`, `SHUT` at `apps/desktop/src/lib/mascot/wisp.ts:19`).
- `apps/desktop/src/lib/mascot/wisp.ts:252-274` idle poses, for emotions with `idle`.
- `apps/desktop/src/lib/mascot/wisp.ts:276-291` `perk`: lifts open, pupil, spark for 600 ms, then undoes only what it set.
- `apps/desktop/src/lib/mascot/wisp.ts:119-123` `dozed` attribute; `apps/desktop/src/lib/mascot/wisp.ts:80` calm is `opts.calm ?? reduce.matches`.
- `apps/desktop/src/lib/mascot/wisp.ts:300-323` `patchSvg` and `draw`; `apps/desktop/src/lib/mascot/wisp.ts:353-367` `tick` (dt capped at 1/30 s).
- `apps/desktop/src/lib/mascot/wisp.ts:393-427` returned API.

## Connected to

- **owns:** [rig](rig.md) (`render`, `ambient`), [emotions](emotions.md) (route, table), [eye-gaze](eye-gaze.md), [resting-face](resting-face.md) (`base`).
- **owned-by:** [wisp-component](wisp-component.md)
- **joins:** `island/island-svelte` calls `look`, `perk`, `blink` through `wispRef` (`apps/desktop/src/lib/island/Island.svelte:339`, `:704`, `:809`).
- **looks-like-but-is-not:** [rig](rig.md) `render`, which is stateless and returns one string.

## If you change this

- **Hits:** `apps/desktop/src/lib/mascot/wisp.ts`; `apps/desktop/tests/unit/lib/mascot/rig.test.ts` (springs `:81`, patchValues `:114`, dozed `:105`); [wisp-component](wisp-component.md) if the API changes; the process [mascot-mood-to-expression](../../processes/mascot-mood-to-expression.md).
- **Does not hit:** `rig.ts` drawing (springs change timing, not shapes); `reference-rig` (the design does not contain timing).

## See

- Source: `apps/desktop/src/lib/mascot/wisp.ts`
- Rules: `apps/desktop/src/lib/mascot/AGENTS.md`
