---
type: object
cluster: mascot
universe: live # live | leftover | ghost
status: verified
description: rig.ts, the pure params-to-SVG renderer of the wisp (render, ambient, STYLE, TINTS)
cites: [apps/desktop/src/lib/mascot/rig.ts, developer-docs/design/mascot/final/rig.js, apps/desktop/tests/unit/lib/mascot/rig.test.ts, apps/desktop/tests/unit/lib/island/notch.test.ts, apps/desktop/tests/integration/lib/island/notch.test.ts, apps/desktop/src/lib/settings.ts, apps/desktop/src/lib/accent.ts, apps/desktop/src/lib/mascot/wisp.ts, apps/desktop/tests/unit/lib/accent.test.ts]
stamp: 6ddcbd7d4fce
---

# Rig (rig.ts)

`rig.ts` turns a `Params` object into an SVG string (`render`), plus the live z/dot HTML (`ambient`), the CSS (`STYLE`) and the colour tints (`TINTS`). It is a TypeScript port of the reference rig.

## Why this shape

Rendering is a pure function of numbers, so the same code serves the live island, the exports and the byte-identity test. Gaze is kept out of the path data (it is a `transform` on tagged groups) so a moving pointer does not rebuild paths.

## Shape

- `apps/desktop/src/lib/mascot/rig.ts:4-10` NEUTRAL (frozen defaults); `apps/desktop/src/lib/mascot/rig.ts:12` `Params`; `apps/desktop/src/lib/mascot/rig.ts:20-26` RANGES (clamp limits used by `face.ts`).
- `apps/desktop/src/lib/mascot/rig.ts:48-61` `route(from, to)`: inserts transitional stops (see [emotions](emotions.md)).
- `glowLayer` (`apps/desktop/src/lib/mascot/rig.ts:369`): the glow is a gradient fitted to a blurred ellipse, not an SVG blur, which stored a bitmap per eye movement.
- `apps/desktop/src/lib/mascot/rig.ts:63` LAYERS, `apps/desktop/src/lib/mascot/rig.ts:66-69` MODES (dark, day inks), `apps/desktop/src/lib/mascot/rig.ts:71-122` TINTS (ten palettes, each dark and day).
- `apps/desktop/src/lib/mascot/rig.ts:172-189` `eyeShape`: lid and lower-lid curves from `open`, `smile`, `lidArch`, `lowerLift`, `blink`.
- `apps/desktop/src/lib/mascot/rig.ts:450-462` `ambient`: HTML for the sleep z's and think dots, animated by CSS on the compositor.
- `apps/desktop/src/lib/mascot/rig.ts:309-325` `STYLE`: keyframes for z's and dots, plus reduced-motion and calm overrides.
- `apps/desktop/src/lib/mascot/rig.ts:450-474` `render`: options `mode`, `tint`, `lod`, `id`, `only`, `ambient`. `ambient: 'still'` (default, line 420) draws z's and dots into the SVG; the live view passes `'none'` (`apps/desktop/src/lib/mascot/wisp.ts:325`).
- `apps/desktop/src/lib/mascot/rig.ts:476-479` `gazeFor` and `apps/desktop/src/lib/mascot/rig.ts:481-482` ATTENTION, PERK (gaze, see [eye-gaze](eye-gaze.md)).

## Connected to

- **owns:** none
- **owned-by:** [wisp-instance](wisp-instance.md) calls `render`, `ambient`, `route`; `apps/desktop/src/lib/settings.ts:2` and `apps/desktop/src/lib/accent.ts:1` import `TINTS`.
- **joins:** [reference-rig](reference-rig.md) (must match), `music/spotify-callback` (renders the callback eyes).
- **looks-like-but-is-not:** [wisp-instance](wisp-instance.md) is the stateful animator that calls `render` many times a second; `rig.ts` holds no state.

## If you change this

- **Hits:** `developer-docs/design/mascot/final/rig.js` first; `apps/desktop/src/lib/mascot/rig.ts`; `apps/desktop/tests/unit/lib/mascot/rig.test.ts` (byte test, range test); `apps/desktop/tests/unit/lib/island/notch.test.ts` (eye size); `apps/desktop/tests/unit/lib/accent.test.ts` for TINTS; the callback eye SVGs in `apps/desktop/src-tauri/assets/`.
- **Does not hit:** `wisp.ts` spring constants (they do not change the drawing); the saved face (`settings.face` is a param map, not a render option).

## See

- Source: `apps/desktop/src/lib/mascot/rig.ts`
- Rules: `apps/desktop/src/lib/mascot/AGENTS.md`
