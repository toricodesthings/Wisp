# Wisp mascot rig — draft 04: Neutral

Open `preview.html` (works from `file://`). Superseded by draft 05; drafts 01–03 sit beside it in `../`.

**Rolling pattern:** the current draft lives at the top level and the one before it in `draft-NN/`. When a new draft lands, the current one moves to `draft-NN/` and the older one moves to `archive/`.

## Direction

**Softness comes from proportion and warm hue, not from blur.** This came out of the draft 03 review:

- Draft 03's unframed oval with a centred dark pupil read as a stare, like a surveillance camera.
- Its airbrushed pupil and catchlights made the eye look wet and 3D, which is where the uncanny feeling came from.

Draft 04 keeps the lantern colour, the bloom and the pupil-led gaze. It redraws the eye in anime cel language:

- A rounder squircle-bean eye, with the upper lid gently hooding the top of the iris at Neutral.
- An always-visible lash that frames the eye.
- A crisp two-zone iris.
- A jewel pupil instead of a dark hole.
- Crisp catchlights.
- Tapered, brush-like brows.

## Layers (back to front)

Each layer is a separate SVG group (`data-part`). Iris, pupil and lid shade sit inside a clip shaped by the lids. The catchlights are clipped to the lids plus the lash, so they can sit over the lash edge and still disappear on a blink.

| Layer | What it is | Moved by |
| --- | --- | --- |
| `glow` | Blurred bloom, sitting low so the light pools from beneath | `glow`; dims as the eye closes |
| `iris` | Deep dome over a crisp, luminous lower crescent with a U-shaped edge, plus a soft bottom glow | lids (clip); the crescent drifts ×1.2 with gaze |
| `pupil` | Crisp tint-dark oval with a lighter core, set slightly high | **gaze ×2.2**, `pupil` size |
| `lidShade` | Faint blurred shadow under the lash | follows the lids |
| `lash` | Filled ribbon along the upper lid, thin at the nose and thickest past the middle, with two soft outer tufts. On dark glass it is deep tint ink with a light upper rim; on daylight glass, umber tint ink. Two small lower ticks at the outer corner | `open`, `lidTilt`, `lidArch`; becomes the closed ‿ on a blink |
| `catchlights` | Solid `#fffdf9` tilted oval over the lash edge, a lower-right dot and two tiny pearls in the crescent | gaze ×0.5, `spark` size; fades as it shrinks or the eye closes |
| `brow` | Tapered filled brush mark, ~20% shorter than draft 03 | `browLift`, `browTilt`, `browArch` |

**Blur inside the eye:** only `lidShade` is blurred. Iris, pupil, lash, catchlights and brows are crisp shapes.

**Gaze:** the pupil moves ×2.2 inside the eye and the whole eye group moves ×1.3, so on screen the pupil travels about as far as in draft 03. The brows move ×1.6, which reads as a small head turn rather than an eyeball rolling in a fixed socket.

## Parameters

An emotion is one set of these values. Neutral:

| Param | Neutral | Range | Meaning |
| --- | --- | --- | --- |
| `open` | 0.66 | 0–1 | Upper lid height. 0.66 is the relaxed hood, 1 is wide (surprise), 0 is a closed ‿ |
| `lidTilt` | 0.2 | −1.5–1.5 | + lifts the outer corner, − droops it |
| `lidArch` | 1 | −1–2 | Upper lid curve |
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

Same as draft 03:

- **Flow between emotions:** every parameter springs toward its target on `GLIDE` (0.32 s, damping 0.93). Brows start at 0 ms, lids at 40 ms, eyes at 80 ms.
- **Gaze:** springs toward the pointer on `SNAP` (0.2 s, damping 0.88).
- **Blink:** 70 ms close, 40 ms hold, 120 ms open, every 2.6–6 s, with a double blink 15% of the time.
- **Idle:** no frames run between events.
- **Reduced motion:** no tracking, slow blinks, parameter changes snap.
- **For the real build:** gaze only changes `translate` on the pupil, catchlights, eye and brow groups. Shapes are rebuilt only during blinks and expression changes.

## Level of detail

At an eye height of 16 px or less, use `lod: 'rest'`:

- **Kept:** lash arch, crescent and the main catchlight.
- **Dropped:** lash tufts, lower ticks, lid shade, the small dot and the pearls.
- **Thickened:** lash (×1.25) and brows (×1.3), so they hold up at 14 px.

## Colour

- **Brows:** starlight cream `#fbeedd` at 72% on dark glass, umber `#3a2820` at 80% on daylight glass.
- **The wisp's light:** iris, pupil, lash and glow come from a tint. The tints are Lantern (default), Moonlight, Ember, Grove, Frost, Mist, Wisteria, Sakura, Tide and Honey, each with a dark-glass and a daylight-glass version.
- **Mist** is now opalescent moonstone: periwinkle-slate fading to warm pearl, with a twilight-indigo pupil. No tint is greyscale.

## Files

- `rig.js`: the rig. `render(params, { mode, tint, lod, only })` returns an SVG string. Plain script that runs in the browser and in Node.
- `preview.html`: Rest scenes, draft 03 vs 04, studio with sliders, layer breakdown, scale check.
- `export.mjs`: `node export.mjs` writes `neutral/{dark,day}/<layer>.svg` + `composed.svg` (Lantern).

## Next round

Emotion presets on top of Neutral: happy, delighted, curious, focused, sleepy, asleep, surprised, concerned.

- **Happy:** needs a true `^ ^` arc mode that bends the closed lash upward and hides the iris. Today `lowerLift` still cuts a bite out of the bottom of the eye.
- **Blush:** soft cheek ovals as an optional layer for delighted or embarrassed.
- **Asleep on dark glass:** the closed eye is a deep lash with a faint rim. Check it still reads at Rest size before relying on it.
