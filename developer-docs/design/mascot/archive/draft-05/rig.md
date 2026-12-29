# Wisp mascot rig — draft 05: Neutral (iteration one)

Open `preview.html` (works from `file://`). It shows draft 04 (`../archive/draft-04/`) beside draft 05. Superseded by draft 06 (emotions) at `../`; drafts 01–04 are in `../archive/`.

**Final:** draft 05 is iteration one, specified in `developer-docs/DESIGN_RIG.md`.

**Rolling pattern:** the current draft lives at the top level and the one before it in `draft-NN/`. When a new draft lands, the current one moves to `draft-NN/` and the older one moves to `archive/`.

## Direction

**Softness comes from proportion and warm hue, not from blur.** Draft 04 moved to anime cel language: a framed squircle eye, a two-zone iris, a jewel pupil, crisp catchlights and brush brows. Its review found the shapes were right but several curves were inverted or too heavy:

- `open` 0.66 made Neutral look drowsy and sad. Draft 05 keeps the eye awake (`open` 0.85) and builds the hood from the lash's belly instead.
- The bright iris zone sagged in the middle (`︶`), so the corners lit up and read as bloodshot. It now arches up behind the pupil (`︵`) with dark walls at the sides.
- The pupil was near-black with a bullseye core, like a lens. It is now a mid-dark tint that lightens toward the bottom.
- The catchlight stood upright (`\`) and was sliced flat by the lid. It is now a wide bean tilted along the lash (`/`).
- The brows were short, thick blobs. They are now slender, longer calligraphic strokes.
- The lash tufts stuck straight out like thorns, and the lower ticks read as stitches. The lash now ends in a wing past the outer corner, its tufts sweep along it, and a faint tapered cradle replaces the ticks.

## Layers (back to front)

Each layer is a separate SVG group (`data-part`). Iris, pupil and lid shade sit inside a clip shaped by the lids. The catchlights are clipped to the lids plus the lash, so they can sit over the lash edge and still disappear on a blink.

| Layer | What it is | Moved by |
| --- | --- | --- |
| `glow` | Blurred bloom, sitting low so the light pools from beneath | `glow`; dims as the eye closes |
| `iris` | Deep dome with a crisp, luminous jewel arching up behind the pupil (`︵`); the dark dome wraps down the sides. Plus a soft bottom glow | lids (clip); the jewel drifts ×1.2 with gaze |
| `pupil` | Crisp oval, 3.9 × 4.8, in a mid-dark tint (72% of the way from `irisTop` to `pupil`) that lightens toward the bottom. Never black | **gaze ×2.2**, `pupil` size |
| `lidShade` | Faint blurred shadow under the lash belly | follows the lash |
| `lash` | Filled ribbon along the upper lid. Its belly hangs into the eye and hoods the top of the iris (~16%); its outer tail sweeps 2.6 past the corner into a lifted wing, with two tufts swept along it. The belly is a shade darker than the iris and casts a soft shadow onto it. On dark glass a light rim traces the top. A faint tapered cradle sits under the outer-lower corner | `open`, `lidTilt`, `lidArch`; the belly shrinks as the eye closes, so it becomes a thin closed ‿ |
| `catchlights` | Solid `#fffdf9` wide bean (3.5 × 2.3, tilted −26° along the lash) kissing the lash edge, a lower-right dot and two tiny pearls in the jewel | gaze ×0.5, `spark` size; fades as it shrinks or the eye closes past half |
| `brow` | Slender calligraphic stroke, 14 wide and at most ~1.8 thick (between draft 04's blob and 05's hairline), curved on both edges | `browLift`, `browTilt`, `browArch` |

**Blur inside the eye:** only `lidShade` is blurred. Iris, pupil, lash, catchlights and brows are crisp shapes.

**Gaze:** the pupil moves ×2.2 inside the eye and the whole eye group moves ×1.3, so on screen the pupil travels about as far as when the eye stayed still. The brows move ×1.6, which reads as a small head turn rather than an eyeball rolling in a fixed socket.

## Parameters

An emotion is one set of these values. Neutral:

| Param | Neutral | Range | Meaning |
| --- | --- | --- | --- |
| `open` | 0.85 | 0–1 | Upper lid height. 0.85 is awake (the hood comes from the lash), 1 is wide (surprise), 0 is a closed ‿ |
| `lidTilt` | 0.2 | −1.5–1.5 | + lifts the outer corner, − droops it |
| `lidArch` | 0.86 | −1–2 | Upper lid curve |
| `lowerLift` | 0 | 0–1 | Lower lid rises (squint) |
| `pupil` | 1 | 0.6–1.4 | Big is delight or wonder, small is alarm |
| `spark` | 1 | 0–1.4 | Catchlight size; 0 hides them |
| `glow` | 1 | 0–1.5 | Bloom strength |
| `gazeX`, `gazeY` | 0 | −1–1 | Where it looks; driven by the pointer |
| `browLift` | 0.43 | −1–1.5 | Brow height |
| `browTilt` | 0 | −1.5–1.5 | + raises the inner ends (worry), − lowers them (focus) |
| `browArch` | 1 | −1–2 | Brow curve |
| `blink` | 0 | 0–1 | Transient, multiplies `open` |

## Motion

Unchanged since draft 03:

- **Flow between emotions:** every parameter springs toward its target on `GLIDE` (0.32 s, damping 0.93). Brows start at 0 ms, lids at 40 ms, eyes at 80 ms.
- **Gaze:** springs toward the pointer on `SNAP` (0.2 s, damping 0.88).
- **Blink:** 70 ms close, 40 ms hold, 120 ms open, every 2.6–6 s, with a double blink 15% of the time.
- **Idle:** no frames run between events.
- **Reduced motion:** no tracking, slow blinks, parameter changes snap.
- **For the real build:** gaze only changes `translate` on the pupil, catchlights, eye and brow groups. Shapes are rebuilt only during blinks and expression changes.

## Level of detail

At an eye height of 16 px or less, use `lod: 'rest'`:

- **Kept:** lash arch with its belly and wing, the iris jewel and the main catchlight.
- **Dropped:** lash tufts, lower cradle, lid shade, the small dot and the pearls.
- **Thickened:** lash (×1.25) and brows (×1.5), so they hold up at 14 px.

## Colour

- **Brows:** starlight cream `#fbeedd` at 72% on dark glass, umber `#3a2820` at 80% on daylight glass.
- **The wisp's light:** iris, pupil, lash and glow come from a tint. The tints are Lantern (default), Moonlight, Ember, Grove, Frost, Mist, Wisteria, Sakura, Tide and Honey, each with a dark-glass and a daylight-glass version.
- **Mist** is now opalescent moonstone: periwinkle-slate fading to warm pearl, with a twilight-indigo pupil. No tint is greyscale.

## Files

- `rig.js`: the rig. `render(params, { mode, tint, lod, only })` returns an SVG string. Plain script that runs in the browser and in Node.
- `preview.html`: Rest scenes, draft 04 vs 05, studio with sliders, layer breakdown, scale check.
- `export.mjs`: `node export.mjs` writes `neutral/{dark,day}/<layer>.svg` + `composed.svg` (Lantern).

## Next round

Emotion presets on top of Neutral: happy, delighted, curious, focused, sleepy, asleep, surprised, concerned.

- **Happy:** needs a true `^ ^` arc mode that bends the closed lash upward and hides the iris. Today `lowerLift` still cuts a bite out of the bottom of the eye.
- **Blush:** soft cheek ovals as an optional layer for delighted or embarrassed.
- **Asleep on dark glass:** the closed eye is a warm lash with a light rim and a wing. Check it still reads at Rest size before relying on it.
