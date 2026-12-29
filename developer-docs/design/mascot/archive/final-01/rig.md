# Wisp mascot rig — final 01 (draft 05 + emotions)

Open `preview.html` (works from `file://`). It shows every emotion as a toggle in the studio, a filmstrip of each transition, and draft 05 (`baseline.js`) beside final 01 at Neutral.

**Same character:** final 01 is draft 05 plus emotions. Neutral renders pixel-identical to draft 05 at rest. Under gaze, fewer than 0.1% of pixels differ, all anti-aliasing along the jewel edge.

## Direction

An emotion only moves parts that already exist. The few that need new shapes (the swirl, blush, z's, thought dots) are layers that are absent at Neutral.

- **Happy `^ ^`:** `smile` bends the closed lid itself, so the lash becomes the arc and the iris disappears, without cutting a bite out of the eye. A smile keeps some glow when the eyes are closed.
- **Asleep:** `smile` below zero deepens the closed `‿`. On dark glass the rim brightens as the eye closes (0.6 → 0.95), so the line still reads at Rest size.
- **Confused `@.@`:** the pupil fades out, the jewel dims, and a light swirl spins in (300° as it arrives) and then holds still. Nothing loops.
- **Thinking:** the gaze leaves the pointer and looks up and to the right, one brow rises, and three thought dots pulse up the same side. The dots stop it reading as an eye-roll (§6: the wisp never judges).
- **Blush:** warm ovals with three faint strokes, a soft half-smile and a shy glance down and away.

## New parameters

Neutral sets all of them to 0, except `track` at 1.

| Param | Range | Meaning |
| --- | --- | --- |
| `smile` | −1–1 | Bends the closed lid: + into `^`, − into a deeper `‿`. No effect on a fully open eye |
| `swirl` | 0–1 | `@.@`: fades the pupil and jewel, spins the swirl in |
| `blush` | 0–1 | Cheek ovals |
| `sleep` | 0–1 | The z's |
| `think` | 0–1 | The thought dots |
| `browSkew` | −1–1 | + raises the right brow and lowers the left |
| `headTilt` | −12–12 | Degrees; the whole face turns about (0, −4) |
| `track` | 0–1 | Runtime only: how much the pointer drives the gaze over the emotion's own `gazeX`/`gazeY` |

## Emotions

`rig.EMOTIONS` holds the presets. Each one only overrides Neutral.

| Emotion | Key moves |
| --- | --- |
| Neutral | — |
| Happy | `open` 0, `smile` 1, brows up and arched, `glow` 1.2 |
| Blush | `open` 0.66, `smile` 0.75, `blush` 1, gaze down-left, `track` 0.15, head −4° |
| Confused | `open` 0.95, `swirl` 1, `spark` 0, `glow` 0.6, left brow up, head 7° |
| Thinking | `open` 0.72, gaze up-right, `track` 0, right brow up, `think` 1, head −3° |
| Asleep | `open` 0, `smile` −0.45, brows low, `glow` 0.55, `sleep` 1, `track` 0 |

**In-between poses** (`transitional: true`, each with a `hold` in ms): Content (160) before Happy, Drowsy (900) before Asleep, Waking (480, with a double blink) after Asleep, and Puzzled (380) before Confused. `rig.route(from, to)` lists the stops. Wake comes first, then doze, puzzle or soft smile, then the target. Every stop springs on `GLIDE` with the usual brow → lid → eye stagger, and a new pick cancels the rest of the route and starts from the stop reached so far.

## Ambient (z's and dots)

- Asleep is a long-lived state, so the loops follow Tori's SVG wrapper rule. `rig.ambient(params, opts)` returns one HTML wrapper per glyph, and CSS (`rig.STYLE`) animates only `transform` and `opacity` on those wrappers. No SVG node repaints and no script frame runs.
- The z's rise from beside the right brow, from (41, −15) to (52, −31), growing ×0.55 → ×1.15 over 4.2 s, three of them a third apart. The dots pulse in sequence every 1.8 s.
- Under reduced motion (`prefers-reduced-motion` or `:root[data-motion=reduced]`) they freeze in a staircase at 0.8 opacity.
- A layer exists only while its level is above 0.01. Its opacity follows the spring (`sleep`, `think`).
- `render(..., { ambient: 'still' })` (the default) draws them in place for exports and thumbnails. A live view passes `ambient: 'none'` and overlays `ambient()`.

## Gaze

Gaze is no longer baked into coordinates. Every group the gaze moves carries `data-gaze="fx fy"` and a `translate`, so a live view moves them by rewriting `transform` alone, without rebuilding a path. The jewel's gradient carries `data-gaze="0 -1"` on `gradientTransform`, so it stays pinned to the eye as in draft 05.

## Files

- `rig.js`: the rig. `render`, `ambient`, `route`, `EMOTIONS`, `STYLE`. Plain script that runs in the browser and in Node.
- `preview.html`: Rest scenes, emotion gallery, studio with emotion toggles and in-between poses, transition filmstrips, the 05 vs 06 Neutral check, layers and scale.
- `export.mjs`: `node export.mjs [emotion|all]` writes `export/<emotion>/{dark,day}/<layer>.svg` + `composed.svg` (Lantern).
- The desktop app port is `apps/desktop/src/lib/mascot/rig.ts`. It renders byte-identically to this `rig.js` (checked across every emotion, glass, tint, LOD and layer).
