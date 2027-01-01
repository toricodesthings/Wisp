# Wisp mascot rig — draft 08 (drawn, not rendered; acted, not interpolated)

Open `preview.html` (works from `file://`). `baseline.js` is final 02. The "Final 02 vs draft 08" panel follows whichever emotion the studio is playing.

## Direction

A polish pass from an animator's and anime artist's review of final 02. It felt "cheap": plastic eyes and a robot imitating emotions. The brows, catchlights, blush and tints stay. What changes is how the eyes are lit and drawn, a touch of almond in the shape, and how they move.

## Look

| Area | Change |
| --- | --- |
| Glow | The halo (reaching 2.1× the eye's half-width) becomes a low pool of lantern light on the glass under each eye: reach ×0.72 wide, ×0.5 tall, centre 6 lower, opacity ×0.8. It still tightens behind a closed eye |
| Soft cel shading | Clear bands in place of the airbrushed dome, jewel, pupil and iris-glow gradients. Each band's edge feathers over a short ramp, so the shapes read as drawn without rough colour edges: a mid iris falling gently from `mix(irisTop, irisMid, .26)` to `.4`, a lit crescent `mix(irisMid, irisBottom, .3)` that fades in over its top 20%, a smaller inner crescent in `irisBottom` (top 30%), and a flat pupil |
| Shape | A soft almond: the outline exponents drop from 2.1/2.05 (top/bottom) to 1.85/1.75, so the dome and cheek narrow into the corners, and the outer corner lifts 0.9 (a shear, so lids and lash follow) |
| Lash | A fine line in place of the thick glued-on cap: 0.55 at the inner corner swelling to about 2 over the outer third (was 0.4 to 2.3), with a fuller eyeliner band across the top of the iris, 2.3 deep (was 2.7). The lid shadow under it does the hooding now. Two fat tufts become three hairline strands flicking outward (1.4, 2, 2.6 long) |
| Lower lash line | The outer cradle runs further in (from u −0.2, was 0.4) and thinner (0.6, was 0.85), so the eye is framed top and bottom like the references |
| Iris fibres | Nine fine radial strokes fan down from the pupil into the lit half, in `irisBottom` at .22, moving with the pupil. Full LOD only |
| Lash shadow | The blurred lid shade becomes a drawn band with a two-step feather (strokes 3 at .6 and 5.4 at .28), 1.2 below the lash edge, in `mix(irisTop, lidShade, .3)` |
| Limbal edge | A thin darker line just inside the opening (1.2, or 1.6 at Rest) in the same shade ink at .7, so the eye reads as drawn, not as a glossy bead |
| Lash and rim on dark glass | The lash stays the darkest ink in both modes (`mix(irisTop, pupil, .4)` dark, `.6` day); a mid-tone lash read as a lighter cap pasted on. On dark glass a fine lit rim in `line` runs along its top, which reads as eyeliner: it fades in slowly from the inner corner, is full over the outer third and tapers into the wing; a band 1.2 wide (1.5 at Rest), opacity 0.95 closed → 0.85 open |
| Blur | Only the blush keeps a blur, the anime convention. No filter remains inside the eye |

## Motion

All of it is event-driven: no frames run at rest, and Calm or reduced motion still snaps (no wind-ups, no saccade springs).

| Area | Change |
| --- | --- |
| Acting (`ACTING`, `SPRINGS`, `PARTS`) | Each emotion moves its part groups (brows, gaze, lids, eye) on its own spring and start time, with an optional wind-up pose. **Surprised:** a 67 ms wind-up (open .72, brows .28), then the eyes pop (0.15 s, 0.7) and the brows lift 33 ms later (0.26 s, 0.55), overshooting a touch and settling. **Concerned:** brows lead slowly (0.6 s, 0.95), gaze drops at 150 ms, lids follow at 200 ms, one slow blink at 260 ms. Delighted, Curious, Happy, Thinking, Focused, Drowsy and Asleep get their own timing; the rest keep GLIDE at 0/40/80 ms |
| Saccades (`SACCADE`) | The gaze holds a fixation until the target moves 0.15, then the pupils jump (dart, 0.09 s) while the eyes and brows groups trail (follow, 0.42 s). A jump over 0.6 brings a partial blink (depth 0.7). Relaxing after 2.4 s is one small saccade, not a glide |
| Leading eye | The eye on the side of the jump leads by 16 ms, and its blink leads by 8 ms. The rig takes optional `gazes` ([[x, y], [x, y]]), `blinks` ([l, r]) and `headX`/`headY`. Head groups carry `data-head`, eye parts `data-gaze` |
| Blink (`BLINK`) | 60 / 35 / 155 ms (was 70 / 40 / 120). The lower lid rises `0.18·blink` and the brows dip 1.1 (was 0.7) with it |
| Happy | `lowerLift` 0.7, so Content's squint carries straight into the `^` instead of passing through an almond shape. No effect on the closed pose |

## Rest size

The preview's Rest pills now match the app: a 44 px box with full detail (eyes about 17 px). The app never calls `lodFor`, so the rest LOD only shows in the scale strip at 12 and 16 px.

## Not in this draft

- **App port.** On approval: `rig.ts` matches this `rig.js`. `wisp.ts` takes `ACTING`, `SACCADE` and `BLINK` and moves `data-head` groups on their own spring. MASCOT.md's Rest rule changes to "judge at the 44 px box".
- **Triggers.** When each emotion shows (`mood.ts`, reactions) is unchanged.
