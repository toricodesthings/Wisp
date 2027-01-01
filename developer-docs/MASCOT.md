# The wisp

The guide to Wisp's mascot: who it is, how it behaves, and how its eyes are rigged and animated. It turns [MANIFESTO.md](../MANIFESTO.md) into shapes, numbers, and motion. If anything here conflicts with the manifesto, the manifesto wins.

- **Current design:** Final 03 (draft 08: drawn, not rendered; acted, not interpolated). It keeps final 02's emotions, brows, catchlights, blush and tints. The eyes become soft cel bands under a fine lash and eyeliner with a touch of almond, and each emotion is acted on its own springs, with saccades and a leading eye.
- **Reference rig:** `design/mascot/final/` (`rig.js`, `preview.html`, `rig.md`). Open `preview.html` to see every emotion, transition and layer.
- **In the app:** `apps/desktop/src/lib/mascot/`.
  - `rig.ts` draws the eyes and must render byte-identically to the reference `rig.js`.
  - `wisp.ts` runs them: springs, blinks, gaze, attention, idle poses and the perk.
  - `mood.ts` picks the emotion.
  - `Wisp.svelte` is the component.
- **Changing it:** follow `design/AGENTS.md`. A new look starts as a draft, and only an approved draft replaces `final/`.

## Character

**Anime, not robot.** Soft cel-shaded eyes, lit from below like a lantern. Eight drafts taught these rules:

- **Softness comes from proportion and warm hue, not blur.** Airbrushed pupils and wet highlights look uncanny. Draw bands with short feathered edges; only the blush is blurred.
- **The pupils do the looking.** Without a pupil the gaze is lost, and a black pupil looks like a camera lens. The pupil is a mid-dark jewel in the eye's own colour.
- **Awake, not drowsy.** The lid stays high. The gentle hood over the iris comes from the lash's shadow band, not from a lowered lid.
- **Restrained anime.** A fine dark lash with a small wing and three hairline strands, eyeliner along its top, a round main catchlight with one smaller one below it, and slender brows. No sparkle clusters and no heavy lash fans: a thick lash reads as glued on.
- **The catchlight is the life.** A flat or hooded lid without sparkle reads as unimpressed, so every awake pose keeps `spark` ≥ 1 except Confused's swirl.
- **It notices movement, not you.** It follows a moving pointer, then relaxes once the pointer is still. No locked stare, no stern brows: no preset lowers both inner brow ends.
- **Every change must read at Rest.** Judge it in the 44 px Rest box (eyes about 17 px, full detail) on dark and daylight glass, not only at studio size.
- **No mouth.** The eyes and brows carry all the expression.
- **Expression, not judgement.** Every emotion reacts to the world, never to how well the user is doing.

## How it works

1. **The pose.** At any moment, the eyes are one set of [parameters](#parameters): how open, where the brows sit, where the gaze points.
2. **Emotions.** An emotion is a preset that overrides some of those parameters on top of Neutral.
3. **Choosing one.** `mood()` picks the emotion from what's going on.
4. **Changing.** When the emotion changes, every parameter springs to its new value, and some emotions pass through in-between poses on the way.
5. **The gaze.** It follows the pointer on its own spring, without rebuilding any shapes, and relaxes once the pointer is still.
6. **Drawing.** `render()` draws the parameters as layered SVG. Nothing runs between changes.

## Expressions

### When each one shows

Three layers. A **mood** lasts as long as its cause. A **reaction** is a short event that overrides the mood and then lets it return. A **held** expression lasts as long as a page or gesture holds it (typing in any text field, scrubbing the Weather chart, Music playback state, Finance status and Sentiment, or the Profile page's account state). Active, user-facing events outrank passive ones. The full precedence is: an emotion preview in Settings, then Content while Settings → Wisp is open, then Thinking while typing in any text field, then a running reaction, then the held expression, then the mood.

**Mood:** `mood()` checks these in order, and the first match wins:

| Situation | Emotion |
| --- | --- |
| Expressions turned off in Settings | Neutral (and no reactions) |
| A glance is showing | Happy |
| A timer is running (it has something to tell you, so it stays awake) | Focused |
| Sleep when idle on, idle 8 min (5 min from 23:00 to 06:00) | Asleep |
| Sleep when idle on, idle 3 min (1 min at night) | Drowsy |
| Typing in another app outside Wisp (held 2.5 s after last key) | Focused |
| Something has been loading for 1–8 s | Confused |
| Something has been loading for over 8 s | Thinking |
| A stopwatch is running | Focused |
| Otherwise | Neutral |

- Music playing doubles both idle thresholds. Idle counts as 0 while Wisp is open.
- Loads under 1 s show nothing.
- A new mood waits until the last one has shown for 600 ms. Reactions don't wait.
- Typing in any text input holds Thinking for 1.6 s after the last edit, and drops immediately on blur, submit, navigation or close.

**Reactions:** `REACTIONS`, each given the gap since its last relevant event, so repeats soften or vanish:

| Trigger | Reaction | Repeats |
| --- | --- | --- |
| Wisp opens | Blush 2.4 s, then it looks back at you | Reopened within 2 min: Content 0.8 s. Within 20 s: none |
| Music starts | Happy 1.5 s | Silence under 60 s before it: none |
| You return while it's asleep | Waking, then Content 1.7 s | — |
| A load that showed Confused or Thinking succeeds | Content 0.6 s | A failed load gets nothing |
| You return while it's drowsy | One blink | — |
| You pick a day on the Weather page | Snow day: Happy 1.2 s. Clear or mostly clear: Content 0.8 s | Same day within 20 s, or any pick within 4 s of the last: none |
| You open the Weather page while it's snowing | Happy 1.5 s | At most once per 10 min |
| A sign-in finishes while the Profile page is open | Delighted 1.6 s | — |
| You click a ticker on the Finance page | ≥ +5%: Happy 1.5 s · +1.5%..+5%: Delighted 1.4 s · +0.15%..+1.5%: Content 1.1 s · −0.15%..−5%: Concerned 1.3 s · ≤ −5%: Surprised 1.4 s | Same ticker within 15 s: none; silent while stale |

**Held:** page-scoped expressions (`skyMood()`, Music playback, `financeMood()`, `accountMood()`) change at most every 250 ms and drop when the gesture ends, the page changes or the island closes. They are off when Expressions are off, and never fire the wake or blink reactions.

| Context | Emotion |
| --- | --- |
| Weather scrub: night (between sunset and next sunrise) | Drowsy |
| Weather scrub: within 30 min of sunrise | Waking |
| Weather scrub: snow | Happy |
| Weather scrub: freezing rain or thunderstorm | Puzzled |
| Weather scrub: clear or mostly clear, daytime | Content |
| Music page while playing | Content |
| Music page while idle | Drowsy |
| Finance: network offline | Confused |
| Finance: source unavailable | Puzzled |
| Finance: searching, initial load, or slow update (≥ 65 s without live tick) | Thinking |
| Finance: stale (> 90 s without error) | Drowsy |
| Finance Sentiment view: loading | Thinking |
| Finance Sentiment view: Extreme Fear (< 25) / Fear (25–44) / Neutral (45–55) / Greed (56–74) / Extreme Greed (≥ 75) | Concerned / Puzzled / Curious / Content / Delighted |
| Profile: signed out / ended by Mistwood / sign-in failed | Curious / Puzzled / Concerned |
| Profile: waiting for the browser | Thinking |
| Profile: signed in / showing saved details offline | Content / Drowsy |
| Anything else | None, so the mood shows |

No reactions fire while the forecast is stale.

### The emotions

Each preset only overrides Neutral. The exact values live in the reference `rig.js` (`EMOTIONS`). An emotion only moves parts that already exist. The few that need new shapes (swirl, blush, z's, thought dots) are layers that stay absent at Neutral.

| Emotion | Reads as | Moves |
| --- | --- | --- |
| Neutral | Awake, notices you, then relaxes | — |
| Happy | `^ ^` | `open` 0, `smile` 1 bends the closed lid into an arc, `lowerLift` 0.7 (so Content's squint carries into the `^`), brows up and arched, `glow` 0.9 (a hint of depth, not a halo), `track` 0.5 |
| Delighted | Open, sparkling, smiling eyes | `open` 0.86, `lowerLift` 0.42, `smile` 0.5, `pupil` 1.2, `spark` 1.3, `glow` 1.12, brows up and arched, head 3° |
| Blush | Bashful | Half-smile (`open` 0.66, `smile` 0.75, `lowerLift` 0.3), `blush` 1, a shy glance down and away, `track` 0.15, head −4° |
| Surprised | "Oh!" | `open` 1 (the lash belly thins), `lidArch` 1.1, `pupil` 0.94 (not small: wonder, not alarm), `spark` 1.25, `glow` 1.15, brows high and arched (`browLift` 1.45, `browArch` 1.6), `track` 0 |
| Curious | Leaning in | `open` 0.94, `pupil` 1.16, `spark` 1.15, left brow up (`browSkew` −0.45), head 8°, `track` 1 |
| Thinking | Pondering | `open` 0.72, gaze up-right, `track` 0, right brow up and arched (`browSkew` 0.95, `browArch` 1.15, `browLift` 0.5), `think` 1, head −3°. Idle: hops between gaze (0.55, −0.62) and (0.2, −0.5) while the brows bob between skew 0.95 and 0.65. The thought dots keep it from reading as an eye-roll |
| Focused | Settled on the work | `open` 0.64 with a flatter lid (`lidArch` 0.55, its distinct silhouette), `lowerLift` 0.2, `pupil` 0.94, `spark` 1.05, brows low and flat (`browLift` 0.1, `browArch` 0.5, no tilt), gaze down to the island's content (`gazeY` 0.6), `track` 0.2 |
| Concerned | Soft worry, still kind | Inner brow ends up (`browTilt` 1, `browLift` 0.62, `browArch` 0.65), `lidTilt` −0.15, `pupil` 1.08, `glow` 0.9, `gazeY` 0.15, head −3°, `track` 0.6 |
| Confused | `@.@` | `open` 0.95, `swirl` 1 (the pupil fades and a swirl spins in, then holds still), no catchlights, `glow` 0.6, left brow up, head 7°, `track` 0 |
| Asleep | Closed eyes, drifting z's | `open` 0, `smile` −0.45 deepens the closed `‿`, brows low and soft, `glow` 0.55, `sleep` 1, `track` 0, head 2.5° |

An emotion may list `idle` poses. A live view alternates between them every 1.8–3.2 s once its route has arrived, never under calm or while hidden.

### In-between poses

These are stops on the way to an emotion, each held for a moment:

- **Waking** (480 ms, with a double blink) after Asleep.
- **Drowsy** (900 ms) before Asleep.
- **Puzzled** (380 ms) before Confused.
- **Content** (160 ms) before Happy: smiling eyes, a rounded lid (`open` 0.62, `lidArch` 0.95) with the lower lid pushed up into a smile curve (`lowerLift` 0.72, `smile` 1), `spark` 1.2, soft brows. Also held for clear daytime weather and the Music page while playing.

`route(from, to)` returns the stops in that order (waking first, then drowsy, puzzled or content, then the target). A new emotion cancels the rest of the route and starts from the stop already reached.

### Ambient z's and dots

Asleep can last all night, so these loops follow the Tori SVG wrapper rule.

- **Rendering:**
  - Each glyph is a full-box HTML wrapper holding a tiny SVG.
  - CSS (`rig.STYLE`) animates only `transform` and `opacity` on the wrapper, so it runs on the compositor with no script frames.
  - A live view overlays `ambient()`. `render()` draws the glyphs still, for exports and thumbnails.
- **z's:** three of them, 4.2 s apart by thirds.
  - Each rises from (41, −15) to (52, −31), scaling 0.55 → 1.15.
  - Each fades in over the first 18% and fades out at the end.
- **Dots:** r 0.9, 1.25 and 1.65, climbing up-right. Each pulses 0.25 → 1 opacity every 1.8 s, 0.3 s apart.
- **Ink:** the tint's `line` on dark glass, the lash ink on daylight glass.
- **Visibility:** a layer exists only while its level (`smoothstep(0.35, 1, sleep)` or `smoothstep(0.3, 1, think)`) is visible, and the wrapper's opacity follows that level.
- **Reduced motion:** the z's freeze in a staircase at 0.8 opacity, and the dots hold at 0.75.

## Motion

- **Springs:** Tori house springs, as stiffness and damping for a unit mass: `ω = 2π/response`, `k = ω²`, `c = 2·ratio·ω`.
  - `SPRINGS` (response s, ratio): `snap` (0.2, 0.88) and `glide` (0.32, 0.93) as before, plus `pop` (0.15, 0.7), `lift` (0.26, 0.55), `ease` (0.6, 0.95), `melt` (0.9, 1), `dart` (0.09, 0.72) for the pupils and `follow` (0.42, 0.92) for the head. `pop` and `lift` overshoot a touch on purpose (past Tori's 0.15 bounce cap), so Surprised and Delighted land alive.
  - They integrate with semi-implicit Euler: dt capped at 1/30 s, split into fixed substeps of at most 1/120 s.
  - The integrator is stable only while `4 − 2c·h − k·h² > 0`, which for `dart`, the stiffest, means steps under about 14 ms (29 ms for `snap`). Without substeps, one slow frame makes the gaze diverge.
  - A spring settles once its distance to the target and its velocity are both below 1e-3.
- **Acting (`ACTING`, `PARTS`):** an emotion change moves four part groups, each on its own spring and start time: `brows` (with head tilt), `gaze` (with `track`), `lids` (with `smile`) and `eye` (pupil, spark, glow, swirl, blush, sleep, think).
  - Default: all on `glide`, brows and gaze at 0 ms, lids at 40 ms, eye at 80 ms.
  - Surprised and Delighted hold a short wind-up pose first (67 / 60 ms, lids lower, brows down), then pop open with the brows lifting 33–40 ms later.
  - Concerned eases: brows lead, gaze drops at 150 ms, lids and eye at 200 ms, and one slow blink at 260 ms.
  - Curious, Happy, Thinking, Focused, Drowsy and Asleep have their own orders; Drowsy and Asleep melt. The values live in `ACTING`.
- **Blink (`BLINK`):** 60 ms close (ease-in), 35 ms hold, 155 ms open (ease-out cubic). The lower lid rises `0.18·blink` and the brows dip 1.1 with it, and the trailing eye blinks 8 ms behind the leading one.
  - One every 2.6–6 s, doubled 15% of the time.
  - Focused blinks 1.6× less often, and Drowsy blinks take twice as long.
  - An emotion change blinks 30% of the time, and leaving Focused always does (not on the way through Waking).
  - Paused while the window is hidden, while the target `open` is 0.25 or less, and while `sleep` is up.
- **The light comes on (`PERK`):** when the pointer enters the island, `open` +0.06, `pupil` +0.08 and `spark` +0.2 (capped at their ranges) for 600 ms, then the springs glide back. Only on entering, a choice the user made; never for movement elsewhere, asleep, under calm or while one is already running. An emotion picked meanwhile keeps its own targets.
- **Idle:** no frames run between events.
- **Calm** (Settings: system, on or off; "system" follows reduced motion):
  - The pointer isn't tracked.
  - Blinks come every 7–10.4 s, never doubled, and emotion changes don't add any.
  - Parameter changes snap instead of springing: no wind-ups, no stagger, no saccade springs.

## Gaze

The gaze target comes from the pointer's offset from the eyes' centre, the midpoint between the eyes at y = 0 (61% down the viewBox):

```
nx = dx / 140,  ny = dy / 110          // CSS px; vertical is more sensitive
k  = 1 / (hypot(nx, ny) + 1)
gaze = (nx·k, ny·k·(ny < 0 ? 0.62 : 1)) // |gaze| = d/(d+1) < 1 in every direction
```

This is `gazeFor(dx, dy)` in the rig.

- **Saturation is elliptical, not per axis,** so a diagonal pointer never pushes the gaze further than a straight one.
- **Upward is scaled to 0.62,** which keeps the pupil under the lash belly. The island sits at the top of the screen, so most gaze is down and sideways, where the eye has room.
- **The target** is `lerp((gazeX, gazeY), pointer gaze, track·held)`.
- **Saccades (`SACCADE`):** while following the pointer, the gaze holds its fixation until the target moves 0.15, then the pupils jump on `dart` while the head (the eye and brow groups) trails on `follow`. The eye on the side of the jump leads by 16 ms. A jump over 0.6 brings a partial blink (depth 0.7). Emotion changes and the relax after stillness jump at once.
- **Attention (`ATTENTION`):** `held` is 1 while the pointer moves. After it has been still for 2.4 s, `held` drops to 0.35 and the gaze relaxes toward the emotion's own; the next move is noticed again.
  - It retargets on pointer move and scroll, and whenever an emotion lands.
  - `track` decides how much an emotion lets the pointer lead.
- **Outside the island:** the shell feeds the desktop cursor to `look(x, y)` in window CSS px. It polls at 30 Hz and sends only when the cursor moves, so the eyes keep following outside the island.
- **Rest:** when the pointer leaves, when following is off, or under calm, the gaze returns to the emotion's own gaze (0, 0 at Neutral).
- **Parallax:** per eye, the pupil and iris fibres move `(3.8·gx, 3.4·gy)`, the lit crescents `(1.2·gx, gy)` and `(1.5·gx, gy)`, and the catchlights ×0.5. On the head spring, the eyes group moves `(1.3·hx, 0.9·hy)` and the brows `(1.6·hx, 1.1·hy)`, so it reads as a slight head turn that trails the eyes.

## Colour

- **No signature colour** (§5). Iris, pupil, lash and glow come from a tint. The app starts on Frost, and `render` falls back to Lantern.
- **Tints:** Lantern, Moonlight, Ember, Grove, Frost, Mist, Wisteria, Sakura, Tide and Honey. None is greyscale.
- **Values per tint:** each tint has a dark-glass set and a daylight-glass set of `irisTop`, `irisMid`, `irisBottom`, `irisGlow`, `pupil`, `lidShade`, `line`, `glow` and `glowOpacity`. The hex values live in the reference `rig.js` (`TINTS`).
- **Brows:** starlight cream `#fbeedd` at 72% on dark glass, umber `#3a2820` at 80% on daylight glass.
- **Catchlights:** `#fffdf9` in both modes.

## Level of detail

At an eye height of 16 px or less (Rest size), use `lod: 'rest'`. `lodFor()` picks it, and `apps/desktop/tests/unit/lib/island/notch.test.ts` checks that the eyes still fit `NOTCH`.

- **Kept:** the lash with its belly and wing, the iris jewel, the main catchlight and the lower catchlight dot.
- **Dropped:** the strands, the lower lash line, the lid shade, the iris fibres, the pearls and the blush strokes.
- **Enlarged:** pupil ×1.1 (so its offset from the catchlight reads), catchlights ×1.1 (dot r 1.35), blush ×1.15 opacity with a 5.6 × 2.4 core, lash ×1.25, eyeliner 1.5, limbal edge 1.6, brows ×1.5, swirl stroke 1.5, z's ×1.35 with stroke 1.5, dots ×1.25.
- The app's Rest box is 44 px and draws full detail; the rest LOD is for smaller thumbnails.

## Building it into the island

These follow from Law 3 (light on the machine) and the Tori motion rules:

- **Gaze is compositor-only.** A pointer move changes only `translate` on the groups tagged `data-gaze="fx fy"` (per eye: the pupil, fibres, lit crescents and catchlights) and `data-head="fx fy"` (the eyes and brows groups). A pointer move never rebuilds a path.
- **Shapes rebuild only when lid or brow parameters change,** during blinks and expression changes. The SVG is cached between those.
- **No rAF loop at rest.** Springs run only while something is moving.
- **One gradient set per tint and mode,** shared by both eyes. Blur filters exist only while the blush shows.
- **Every layer stays a separate `data-part` group,** so a skin or user customisation can restyle one layer without touching the others.

## Rig reference

### Coordinate system

| Constant | Value | Meaning |
| --- | --- | --- |
| `RX`, `RY` | 11.5, 12 | Eye half-width, half-height |
| `EYE_X` | 27 | Eye centre offset from the face centre |
| viewBox | `-60 -38 120 62` | Eye height is 24 of the 62 units, centred at y = 0 (61% down) |
| `N` | 36 | Outline samples, Chebyshev-spaced (`u = −cos(πi/(N−1))`) so the corners are dense |

`u` runs from −1 at the inner corner (nose side) to +1 at the outer corner. `side` is −1 for the left eye and +1 for the right, and `x = side·EYE_X + side·u·RX`, so the two eyes mirror each other.

### Geometry

- **Outline:** a soft almond. The top half-height is `RY·(1−|u|^1.85)^(1/1.85)` and the bottom is `RY·(1−|u|^1.75)^(1/1.75)`, and the whole eye shears up `0.9·u` so the outer corner lifts.
- **Upper lid,** with `o = open·(1−blink)`:
  - `lid(u) = yC + arch·u² − lidTilt·0.17·RY·u`, clamped to the outline.
  - `yC = lerp(lerp(0.35·RY, −0.25·RY, smile), −RY−1.5, o)`.
  - `arch = lerp(lerp(−0.18·RY, 0.62·RY, smile), 0.72·RY·lidArch, o)`.
  - `smile` only shapes the closed lid. At 0 it is the closed `‿`, at 1 the happy `^`, and below 0 (it extrapolates) a deeper sleeping `‿`.
- **Lower lid:** `yL = lerp(RY+3, 0.2·RY, clamp(lowerLift + 0.18·blink))`. It meets the upper lid as the eye closes, with weight `smoothstep(0, 0.4, o)`.
- **Aperture:** the upper and lower lids joined with a Catmull-Rom spline. It clips the iris, the pupil and the lid shade.
- **Ribbon strokes:** the lash, eyeliner, brows and lower lash line are filled shapes, not vector strokes. Each one is offset along upward unit normals by its own width above and below the line, so it reads as one brush mark.
- **Head:** the face group (eyes and brows) rotates `headTilt`° about (0, −4).

### Layers, back to front

| Layer | Shape | Gaze factor |
| --- | --- | --- |
| `glow` | A low pool of lantern light on the glass under the eye, not a halo: a radial gradient centred lerp(0.5, 4, g) + 6 below the eye, reaching ×0.72 wide and ×0.5 tall of the old halo, with g = smoothstep(0, 0.6, o), so it tightens behind a closed eye. Opacity `0.8·glowOpacity·glow·(0.1+0.9·max(o, 0.16·smile))`. Fill warms toward the blush ink by `0.45·blush` | with the eye |
| `blush` | Only when `blush` > 0, centred (cx + side·2.2, RY + 1.6). A wide wash 8.6 × 3.8 (up 0.4, opacity 0.6, blur σ 2.4) in mix(`#ff8f9e`, `glow`, 0.3), and a deeper core 5 × 2.1 (Rest 5.6 × 2.4, blur σ 1.4) in mix(`#ff6f88`, `glow`, 0.12 dark / 0.05 day). Three strokes `l1.2 −2.1` spaced 2.2 in a lighter mix at opacity 0.85 (full LOD only). Group opacity `blush·0.8` dark, `·0.68` day, ×1.15 at Rest | with the eye |
| `iris` | Soft cel bands, clipped to the aperture. A mid iris falling from mix(`irisTop`, `irisMid`, 0.26) to 0.4; a lit crescent in mix(`irisMid`, `irisBottom`, 0.3) arching up behind the pupil (`︵`), fading in over its top 20%; a smaller inner crescent in `irisBottom` (top 30%). Nine radial fibres fan down from the pupil in `irisBottom`, stroke 0.35 at 0.22 (full LOD only). A limbal edge traces the opening in the shade ink at 0.7 (1.2, Rest 1.6) | crescents ×1.2 and ×1.5, fibres ×3.8 |
| `pupil` | Ellipse 3.9 × 4.8 (× `pupil`, ×1.1 at Rest) at y = −0.8, flat mix(`irisTop`, `pupil`, 0.72). Never black. Fades by `1 − smoothstep(0.05, 0.5, swirl)` | **×3.8, ×3.4** |
| `swirl` | Only when `swirl` > 0. Archimedean spiral, 2.6 turns to r 8.6, centred (cx, 0.6), mirrored per side, stroke `irisBottom` 1.1 (rest 1.5). Opacity `smoothstep(0.15, 0.7, swirl)`, rotated `side·300°·swirl`, so it spins in and holds still. The jewel dims to `1 − 0.8·swirl` | fixed |
| `lidShade` | A drawn band along the lash's lower edge, moved down 1.2, with a two-step feather (stroke 3 at 0.6 over 5.4 at 0.28) in mix(`irisTop`, `lidShade`, 0.3). It does the hooding. No blur. Full LOD only | with the lash |
| `lash` | A fine ribbon along the upper lid. Above the lid: `0.55 + 1.45·t^1.4·√(1−t)/0.345` (×1.25 at Rest), where t = (u+1)/2, so it is a hairline at the nose and about 2 over the outer third. Below the lid, the eyeliner band: `2.3·sin(πt)^1.1`, scaled by the hood, so it vanishes on a blink and thins on a wide-open eye. The wing continues 2.4 past the corner along `y −= 0.3s + 0.14s²` and tapers to a point. Three hairline strands flick outward near u = 0.6, 0.78 and 0.92 (1.4, 2 and 2.6 long). Ink is mix(`irisTop`, `pupil`, 0.4) on dark glass, 0.6 on daylight, always the darkest ink. Dark glass adds a lit `line` rim along its top, the eyeliner: it fades in from the inner corner, is full over the outer third, tapers into the wing, 1.2 wide (Rest 1.5), opacity 0.95 closed → 0.85 open. A lower lash line under the outer two-thirds (u −0.2–0.96, 0.6 deep, full LOD only) | with the eye |
| `catchlights` | `#fffdf9`, crisp, sized by `spark` (×1.1 at Rest). A round main bean 3.4 × 2.7 rotated −20° at (cx−3.4, −4.4), touching the lash edge. A lower dot r 1.2 (Rest 1.35) at (cx+3.6, 4.6), opacity 0.85, kept at Rest: the double catchlight keeps a 12 px eye looking wet. Pearls r 0.5 and 0.38 in the jewel (full LOD only). Clipped to aperture ∪ lash. Opacity `smoothstep(0.2, 0.7, spark)·smoothstep(0.35, 0.7, o)`, so a small one never reads as a second pupil | ×0.5 |
| `brow` | A ribbon 14 wide (x from −6 to +8 local), centred on an arc of height 1.4·`browArch`. Thickness `0.2 + 1.6·sin(π·u^0.8)^0.9`, so about 1.8 at most with tapered ends. Base y = `−RY − 5.8 − 3.5·browLift + 0.7·blink − side·2.4·browSkew`. Skew also shapes each brow: arch `browArch·(1 + 0.4·side·browSkew)`, and the lowered one knits its inner end by `0.35·skew`, a "hmm" and never a frown, because the other brow stays up | group ×1.6 |
| `ambient` | The z's and thought dots, outside the face group. See [Ambient z's and dots](#ambient-zs-and-dots) | fixed |

### Parameters

| Param | Neutral | Range | Meaning |
| --- | --- | --- | --- |
| `open` | 0.85 | 0–1 | Upper lid. 1 is wide (surprise), 0 is a closed `‿` |
| `lidTilt` | 0.2 | −1.5–1.5 | + lifts the outer corner |
| `lidArch` | 0.86 | −1–2 | Curve of the upper lid and lash |
| `lowerLift` | 0 | 0–1 | Lower lid rises (squint) |
| `pupil` | 1 | 0.6–1.4 | Big is wonder, small is alarm |
| `spark` | 1 | 0–1.4 | Catchlight size; 0 hides them |
| `glow` | 1 | 0–1.5 | Bloom strength |
| `browLift` | 0.43 | −1–1.5 | Brow height |
| `browTilt` | 0 | −1.5–1.5 | + raises the inner ends (worry). No preset uses − (it reads stern) |
| `browArch` | 1 | −1–2 | Brow curve |
| `browSkew` | 0 | −1–1 | + raises the right brow, lowers the left |
| `headTilt` | 0 | −12–12 | Face rotation in degrees |
| `smile` | 0 | −1–1 | Closed-lid shape: + `^`, − deeper `‿`. No effect on a fully open eye |
| `swirl` | 0 | 0–1 | `@.@` |
| `blush` | 0 | 0–1 | Cheek warmth |
| `sleep` | 0 | 0–1 | The z's |
| `think` | 0 | 0–1 | The thought dots |
| `gazeX`, `gazeY` | 0 | unit disk | Where it looks when not following the pointer |
| `track` | 1 | 0–1 | Runtime only: how much the pointer overrides `gazeX`/`gazeY` |
| `blink` | 0 | 0–1 | Transient, multiplies `open` |

## Next

- **More triggers:** new module events that pick an emotion get a row in [When each one shows](#when-each-one-shows), and stay rare, like glances.
