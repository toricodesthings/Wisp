# Wisp mascot rig — draft 01: Neutral

Open `preview.html` to see it live (serve the folder, e.g. `python3 -m http.server`, or open the file directly).

## Concept

**Eyes made of light.** Wisp is a spirit light, so its eyes are lit from within. Each eye is dark under the lid and glows warm at the bottom, like a lantern. There is no white sclera and no mouth.

- **Chibi, calmed down:** the tall bean eye of chibi art, but the upper lid sits slightly lowered and flattened over the top, so it reads relaxed, not startled.
- **Polish comes from layering, not detail:** a gradient iris, a soft lid shadow, two catchlights and a bloom. No outlines around the whole eye, so it never looks like a sticker.
- **Brows** are thin and tapered and float well above the eyes. They do most of the emotional work, which keeps the eyes themselves gentle.

## Layers (back to front)

Each layer is a separate SVG group (`data-part`). The eye layers sit inside a clip shaped by the lids, so closing the lids hides them with no masks to animate.

| Layer | What it is | Moved by |
| --- | --- | --- |
| `glow` | Blurred bloom behind each eye | `glow`, dims with `open` |
| `iris` | 3-stop gradient bean + bright lower glow | clipped by lids; lower glow drifts with gaze |
| `pupil` | Dark tall oval | gaze ×2.6, size `pupil` |
| `lidShade` | Blurred copy of the lash line, under it | follows lids |
| `catchlights` | Big tilted oval + small dot, fixed light source | gaze ×1 (slides across the pupil, so the eye feels glassy) |
| `lash` | Upper lid edge: tapered stroke, thickest at the outer corner, small flick | lids, `lash` weight |
| `lowerLine` | Faint stroke on the outer lower edge | lower lid; fades out as the eye closes |
| `brow` | Tapered arc above each eye | `browLift`, `browTilt`, `browArch`, gaze ×1.5 |

Groups: `eyes` shifts with gaze ×1.2 and `brows` ×1.5, which gives a slight head-turn parallax.

## Parameters

An emotion is one set of these values. Neutral:

| Param | Neutral | Range | Meaning |
| --- | --- | --- | --- |
| `open` | 0.86 | 0–1 | Upper lid height. 0 is a closed ‿ line |
| `lidTilt` | 0.30 | −1.5–1.5 | + lifts the outer corner, − droops it (sad, sleepy) |
| `lidArch` | 1 | −1–2 | Upper lid curve. Low is flat and calm, high is round and alert |
| `lowerLift` | 0.06 | 0–1 | Lower lid rises into a ∩ (smiling eyes) |
| `pupil` | 1 | 0.6–1.35 | Big is delight or wonder, small is alarm |
| `gazeX`, `gazeY` | 0 | −1–1 | Where it looks; driven by the pointer |
| `lash` | 1 | 0.3–1.6 | Lash weight (a customisation, not an emotion) |
| `glow` | 1 | 0–1.5 | Bloom strength |
| `browLift` | 0 | −1–1.5 | Brow height |
| `browTilt` | 0 | −1.5–1.5 | + raises the inner ends (worry), − lowers them (focus) |
| `browArch` | 1 | −1–2 | Brow curve |
| `blink` | 0 | 0–1 | Transient, multiplies `open` |

## Motion

- **Flow between emotions:** every parameter springs toward its target on Tori's `GLIDE` spring (0.32 s, damping 0.93). Starts are staggered: brows at 0 ms, lids at 40 ms, then pupils, glow and lash at 80 ms. This works between any two presets, so no transition needs authoring.
- **Gaze:** `SNAP` spring (0.2 s, damping 0.88) toward the pointer, saturating softly (`d / (|d| + 260)`).
- **Blink:** 70 ms close (ease-in), 40 ms hold, 120 ms open (ease-out); brows dip slightly. Every 2.6–6 s, with a double blink 15% of the time. Paused while the window is hidden.
- **Idle costs nothing:** no frames run between events. The preview's status chip shows this.
- **Reduced motion:** no pointer tracking, blinks every ~7–10 s, and parameter changes snap instead of springing.
- **For the real build:** gaze moves only group `translate`s, so it can run on the compositor. Lid and brow shapes are rebuilt from the parameters only during blinks and expression changes.

## Level of detail

Eye height ≤ 16 px uses `lod: 'rest'`. It drops the lid shade, lower line and second catchlight, and thickens the lash ×1.35 and the brows ×1.3. Above that, `full` is used. Rest in the island is about 14 px.

## Colour

- **Ink** (lash, brows): starlight cream `#fbeedd` on dark glass, umber `#3a2820` on daylight glass.
- **The wisp's light** (iris, pupil, glow) is a tint: Lantern (default, warm amber), Moonlight, Ember and Grove. Each has a dark-glass and a daylight-glass version. Adopting the colour of what's going on (album cover, time of day) means feeding a tint in; the rig itself doesn't change.

## Files

- `rig.js`: the rig, `render(params, { mode, tint, lod, only })` returns an SVG string. Plain script, browser and Node.
- `preview.html`: Rest scenes, studio with sliders, layer breakdown, scale check.
- `export.mjs`: `node export.mjs` writes `neutral/{dark,day}/<layer>.svg` + `composed.svg`.

## Next round

Emotion presets on top of Neutral: happy, delighted, curious, focused, sleepy, asleep, surprised, concerned. Each is a parameter set plus at most one extra layer if a parameter can't express it (e.g. sparkle catchlights for delight).
