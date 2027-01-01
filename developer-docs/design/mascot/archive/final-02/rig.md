# Wisp mascot rig — final 02 (draft 07: livelier, warmer)

Open `preview.html` (works from `file://`). `baseline.js` is final 01. The "Final 01 vs final 02" panel follows whichever emotion the studio is playing.

## Direction

Warmer and more alive at Rest size (eyes 12–16 px), never watchful. Three tones to avoid: surveillance, tenseness, creepiness.

- **The eyes notice movement, not you.** A moving pointer is followed. After it has been still for 2.4 s, the gaze relaxes to 35% of the way toward it (`ATTENTION`), and the next move is noticed again. No locked stare.
- **No stern brows.** No preset lowers both inner brow ends. Focused lost its `browTilt −0.25`.
- **Every change must read at Rest.** Each one was judged in the 30 px pills on dark and daylight glass, not only at studio size.

## What changed from final 01

| Area | Change |
| --- | --- |
| Pupil travel | Gaze factor ×2.2 → **×3.8 sideways, ×3.4 vertical**. At Rest the pupil is ×1.1, so its offset from the catchlight reads at 12 px |
| Upward cap | `gazeFor(dx, dy)` scales upward gaze by 0.62, so the pupil stays under the lash belly. The island sits at the top of the screen, so most gaze is down and sideways, where the eye has room |
| Wide eyes | Past `open` 0.85 the lash belly thins (to 30% at 1). Neutral renders the same as before |
| Closed-eye glow | The bloom shrinks and settles behind a closed eye (`rx` ×1.15, `ry` ×0.75, `cy` 0.5 at `open` 0), and a smile keeps `0.16·smile` instead of `0.3·smile`. Happy `glow` 1.2 → 0.9. A hint of depth, not a halo |
| Blush | Two layers: a wide wash (8.6 × 3.8, σ 2.4) tucked under the eye, and a deeper rose core (5 × 2.1, or 5.6 × 2.4 at Rest), plus the strokes at full size. Opacity `0.8·blush` dark, `0.68` day, ×1.15 at Rest. The eye's glow warms toward the blush ink by `0.45·blush` |
| Brows | A raised brow also arches (`browArch·(1 + 0.4·side·browSkew)`). The lowered one knits its inner end by `0.35·skew`, so it reads as "hmm" and never as a frown, because the other brow stays up. This also sharpens Confused and Puzzled a little |
| Catchlights | Rounder main sparkle (`rx` 3.5 → 3.4, `ry` 2.3 → 2.7, tilt −26° → −20°, a touch lower and inward). The lower second sparkle (r 1.2, or 1.35 at Rest, opacity .85) now stays at Rest, and all sparkles are ×1.1 at Rest. A double catchlight is what keeps a 12 px eye looking wet and alive |
| Sparkle floor | A flat or hooded lid without sparkle reads as unimpressed, so hooded poses keep `spark` ≥ 1. Focused 0.9 → 1.05. Confused's swirl is the only exception |
| The light comes on | `PERK`: when the pointer enters the island, `open` +0.06, `pupil` +0.08, `spark` +0.2 for 600 ms, then the springs glide back. Only on entering (a choice the user made), never for movement elsewhere, never asleep, calm or under reduced motion. The preview's stage stands in for the island |
| Idle poses | An emotion may list `idle` poses. A live view alternates between them every 1.8–3.2 s while the emotion holds, never under calm. Thinking uses this to look between two spots while its brows bob |

## Emotions

New emotions are marked **new**.

| Emotion | Reads as | Key moves |
| --- | --- | --- |
| Neutral | Awake, notices you, then relaxes | Unchanged pose. The new gaze and attention apply |
| Happy | `^ ^` | `glow` 0.9 (was 1.2) |
| **Delighted** | Open, sparkling, smiling eyes | `open` 0.86, `lowerLift` 0.42, `smile` 0.5, `pupil` 1.2, `spark` 1.3, `glow` 1.12, brows up and arched, head 3° |
| Blush | A flush | Pose unchanged. The deeper blush layer does the work |
| **Surprised** | "Oh!" | `open` 1 (the belly thins), `lidArch` 1.1, `pupil` 0.94 (not small, so it reads as wonder rather than alarm), `spark` 1.25, `browLift` 1.45, `browArch` 1.6, `track` 0 |
| **Curious** | Leaning in | `open` 0.94, `pupil` 1.16, `spark` 1.15, left brow up (`browSkew` −0.45), head 8°, `track` 1 |
| Thinking | Pondering | `browSkew` 0.95, `browArch` 1.15, `browLift` 0.5. Idle: hops between gaze (0.55, −0.62) and (0.2, −0.5), and the brows bob between skew 0.95 and 0.65 |
| Focused | Settled on the work | `open` 0.64, `lidArch` 0.55 (a flatter lid: the distinct silhouette), `lowerLift` 0.2, `pupil` 0.94, brows low and flat (`browLift` 0.1, `browArch` 0.5, no tilt), `gazeY` 0.6, `track` 0.2 |
| **Concerned** | Soft worry, still kind | `browTilt` 1 (inner ends up), `browLift` 0.62, `browArch` 0.65, `lidTilt` −0.15, `pupil` 1.08, `glow` 0.9, head −3°, `track` 0.6 |
| Confused, Asleep | — | Unchanged |
| Content (in-between) | Smiling eyes | Redesigned: final 01's narrow, sparkless slit (`open` 0.42, which also hid the catchlight) read as a glare. Now `open` 0.62 with a rounded lid (`lidArch` 0.95, `lidTilt` −0.05), the lower lid pushed up into a smile curve (`lowerLift` 0.72, `smile` 1), `spark` 1.2, `pupil` 1.06, and soft brows (`browLift` 0.7, `browArch` 1.3, `browTilt` 0.15) |

`route()` is unchanged. The new emotions have no stops.

## Not in this draft

- **Triggers.** When each new emotion shows (`mood.ts`, `REACTIONS`) is a separate decision, made once the look is approved.
- **App port.** `rig.ts` and `wisp.ts` (`gazeFor`, attention, idle poses, `PERK` on island pointer-enter) follow `design/AGENTS.md` after approval.
