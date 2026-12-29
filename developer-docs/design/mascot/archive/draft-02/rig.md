# Wisp mascot rig — draft 02: Neutral

Open `preview.html` (works from `file://`). Draft 01 is kept in `draft-01/` for comparison.

## Direction

**Simple, solid eyes with one spark of light.** Draft 01 used anime iris rendering (gradient iris, pupil, lash flick, lid shading). At chibi proportions that hit the uncanny valley and made Wisp look like a toy, not a tool. Draft 02 sits between a chibi face and a flat kawaii icon:

- Each eye is one solid rounded oval, softly lit from below. No pupil, no iris, no lashes.
- One round catchlight gives it life.
- Brows are plain round-capped strokes that float above the eyes. They carry most of the emotion.
- **On dark glass** the eyes are the wisp's own light (Lantern amber) with a soft bloom. **On daylight glass** they are warm dark ink, like the eyes of a hand-drawn character.

## Layers (back to front)

Each layer is a separate SVG group (`data-part`). The eye and spark sit inside a clip shaped by the lids, so closing the lids hides them with no masks to animate.

| Layer | What it is | Moved by |
| --- | --- | --- |
| `glow` | Blurred bloom behind each eye | `glow`; dims as the eye closes |
| `eye` | Solid oval, 2-stop vertical gradient | lids (clip), `size` |
| `spark` | One catchlight, upper-left | `spark` size; drifts slightly against gaze |
| `lid` | Round-capped stroke along the upper lid edge | invisible while open; thickens into a line as the eye closes or squints |
| `brow` | Round-capped arc above each eye | `browLift`, `browTilt`, `browArch` |

Gaze moves whole groups: `eyes` ×2.4, `brows` ×1.6, and the spark against them ×0.6. That reads as a round eye turning, without a pupil.

## Parameters

An emotion is one set of these values. Neutral:

| Param | Neutral | Range | Meaning |
| --- | --- | --- | --- |
| `open` | 1 | 0–1 | Upper lid height. 0 is a closed ‿ line |
| `lidTilt` | 0 | −1.5–1.5 | + lifts the outer corner, − droops it |
| `lidArch` | 1 | −1–2 | Upper lid curve while partly closed |
| `lowerLift` | 0 | 0–1 | Lower lid rises (squint) |
| `size` | 1 | 0.75–1.25 | Eye scale: wide for surprise, small for alarm |
| `spark` | 1 | 0–1.4 | Catchlight size; 0 hides it |
| `glow` | 1 | 0–1.5 | Bloom strength |
| `gazeX`, `gazeY` | 0 | −1–1 | Where it looks; driven by the pointer |
| `browLift` | 0 | −1–1.5 | Brow height |
| `browTilt` | 0 | −1.5–1.5 | + raises the inner ends (worry), − lowers them (focus) |
| `browArch` | 1 | −1–2 | Brow curve |
| `blink` | 0 | 0–1 | Transient, multiplies `open` |

## Motion

- **Flow between emotions:** every parameter springs toward its target on Tori's `GLIDE` spring (0.32 s, damping 0.93). Starts are staggered: brows at 0 ms, lids at 40 ms, then size, spark and glow at 80 ms. This works between any two presets, so no transition needs authoring.
- **Gaze:** `SNAP` spring (0.2 s, damping 0.88) toward the pointer, saturating softly (`d / (|d| + 260)`).
- **Blink:** 70 ms close (ease-in), 40 ms hold, 120 ms open (ease-out); brows dip slightly. Every 2.6–6 s, with a double blink 15% of the time. Paused while the window is hidden.
- **Idle costs nothing:** no frames run between events.
- **Reduced motion:** no pointer tracking, blinks every ~7–10 s, and parameter changes snap.
- **For the real build:** gaze only moves group `translate`s, so it can run on the compositor. Shapes are rebuilt only during blinks and expression changes.

## Level of detail

Eye height ≤ 16 px uses `lod: 'rest'`: brows 2.6 instead of 2, lid line 3 instead of 2.4. The shapes are simple enough that nothing else needs to drop out.

## Colour

- **Brows:** starlight cream `#fbeedd` at 72% on dark glass, umber `#3a2820` at 80% on daylight glass.
- **The wisp's light** (eye, lid line, glow) is a tint: Lantern (default), Moonlight, Ember and Grove. Each has a dark-glass and a daylight-glass version. Adopting the colour of what's going on means feeding a tint in; the rig itself doesn't change.

## Files

- `rig.js`: the rig. `render(params, { mode, tint, lod, only })` returns an SVG string. Plain script, browser and Node.
- `preview.html`: Rest scenes, studio with sliders, layer breakdown, scale check.
- `export.mjs`: `node export.mjs` writes `neutral/{dark,day}/<layer>.svg` + `composed.svg`.

## Next round

Emotion presets on top of Neutral: happy, delighted, curious, focused, sleepy, asleep, surprised, concerned.

- Happy needs a true ^ eye. Pushing the lower lid up currently cuts a bite out of the bottom of the oval. Fix it with a lid mode that bends the closed line upward, rather than squinting.
- Blush (as in the cat reference) is a candidate extra layer for embarrassed or delighted.
