# Wisp mascot rig — draft 03: Neutral

Open `preview.html` (works from `file://`). Archived. Superseded by draft 04 (`../draft-04/`); drafts 01 and 02 are beside it.

## Direction

**Draft 01's colour and depth, softened and cleaned.** Lessons so far:

- Draft 01 (anime iris, tapered lash with a flick, tall stare) had the right warmth and depth, but its realism at chibi proportions felt uncanny.
- Draft 02 (solid ovals) was clean but lost the pupils. Without them the gaze doesn't read.

So draft 03 keeps:

- The lantern iris: deep at the top, glowing warm at the bottom.
- The bloom behind the eyes.
- Two catchlights.
- A pupil, which is what does the looking.

And softens:

- A rounder, fully open eye.
- A soft-edged pupil.
- No lash outline: depth comes from a blurred lid shadow instead.
- Plain round-capped brows.

## Layers (back to front)

Each layer is a separate SVG group (`data-part`). Iris, pupil, lid shade and catchlights sit inside a clip shaped by the lids, so closing the lids hides them with no masks to animate.

| Layer | What it is | Moved by |
| --- | --- | --- |
| `glow` | Blurred bloom behind each eye | `glow`; dims as the eye closes |
| `iris` | 3-stop gradient oval + bright lower glow | lids (clip); lower glow drifts ×1.5 with gaze |
| `pupil` | Soft-edged round-ish oval | **gaze ×3.4 / ×3.2**, `pupil` size |
| `lidShade` | Blurred shadow along the upper lid edge | follows the lids |
| `catchlights` | Feathered tilted oval (a soft sheen, never a hard dot) + small crisp dot, light from the upper left | gaze ×0.5, `spark` size; the oval fades as it shrinks and sits at 50% at Rest, so it never reads as a second pupil |
| `lid` | Round-capped line along the upper lid | invisible while open; thickens into a ‿ as the eye closes or squints |
| `brow` | Round-capped arc above each eye | `browLift`, `browTilt`, `browArch` |

**Gaze is the pupils.** The pupil moves ×3.4 and the catchlights only ×0.5, so you see the pupil slide under a fixed reflection. The whole eye group shifts only ×0.8 and the brows ×1. That's enough for a hint of head-turn without the face sliding around.

## Parameters

An emotion is one set of these values. Neutral:

| Param | Neutral | Range | Meaning |
| --- | --- | --- | --- |
| `open` | 0.95 | 0–1 | Upper lid height. 0 is a closed ‿ line |
| `lidTilt` | 0.2 | −1.5–1.5 | + lifts the outer corner, − droops it |
| `lidArch` | 1 | −1–2 | Upper lid curve while partly closed |
| `lowerLift` | 0 | 0–1 | Lower lid rises (squint) |
| `pupil` | 1 | 0.6–1.4 | Big is delight or wonder, small is alarm |
| `spark` | 1 | 0–1.4 | Catchlight size; 0 hides them |
| `glow` | 1 | 0–1.5 | Bloom strength |
| `gazeX`, `gazeY` | 0 | −1–1 | Where it looks; driven by the pointer |
| `browLift` | 0 | −1–1.5 | Brow height |
| `browTilt` | 0 | −1.5–1.5 | + raises the inner ends (worry), − lowers them (focus) |
| `browArch` | 1 | −1–2 | Brow curve |
| `blink` | 0 | 0–1 | Transient, multiplies `open` |

## Motion

- **Flow between emotions:** every parameter springs toward its target on Tori's `GLIDE` spring (0.32 s, damping 0.93). Starts are staggered: brows at 0 ms, lids at 40 ms, then pupil, catchlights and glow at 80 ms. This works between any two presets, so no transition needs authoring.
- **Gaze:** `SNAP` spring (0.2 s, damping 0.88) toward the pointer, saturating softly (`d / (|d| + 260)`).
- **Blink:** 70 ms close (ease-in), 40 ms hold, 120 ms open (ease-out); brows dip slightly. Every 2.6–6 s, with a double blink 15% of the time. Paused while the window is hidden.
- **Idle costs nothing:** no frames run between events.
- **Reduced motion:** no pointer tracking, blinks every ~7–10 s, and parameter changes snap.
- **For the real build:** gaze only moves the pupil, catchlights and group `translate`s, so it can run on the compositor. Shapes are rebuilt only during blinks and expression changes.

## Level of detail

Eye height ≤ 16 px uses `lod: 'rest'`. It drops the lid shade and the small catchlight, and thickens the brows (2.6 instead of 2) and the lid line (3 instead of 2.4).

## Colour

- **Brows:** starlight cream `#fbeedd` at 72% on dark glass, umber `#3a2820` at 80% on daylight glass.
- **The wisp's light** (iris, pupil, lid line, glow) is a tint: Lantern (default), Moonlight, Ember, Grove, Frost, Mist, Wisteria, Sakura, Tide and Honey. Mist is the colourless option for "neutral glass". Each has a dark-glass and a daylight-glass version. Adopting the colour of what's going on means feeding a tint in; the rig itself doesn't change.

## Files

- `rig.js`: the rig. `render(params, { mode, tint, lod, only })` returns an SVG string. Plain script, browser and Node.
- `preview.html`: Rest scenes, studio with sliders, layer breakdown, scale check.
- `export.mjs`: `node export.mjs` writes `neutral/{dark,day}/<layer>.svg` + `composed.svg`.

## Next round

Emotion presets on top of Neutral: happy, delighted, curious, focused, sleepy, asleep, surprised, concerned.

- Happy needs a true ^ eye. Pushing the lower lid up currently cuts a bite out of the bottom of the oval. Fix it with a lid mode that bends the closed line upward.
- In half-closed poses the big catchlight gets sliced by the lid; sleepy may want it lowered or shrunk.
- Blush is a candidate extra layer for embarrassed or delighted.
