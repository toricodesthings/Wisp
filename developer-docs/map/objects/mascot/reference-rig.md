---
type: object
cluster: mascot
universe: live # live | leftover | ghost
status: verified
description: Design source of the wisp rig (rig.js, export.mjs, rig.md) that rig.ts must match
cites: [developer-docs/design/mascot/final/rig.js, developer-docs/design/mascot/final/export.mjs, apps/desktop/tests/unit/lib/mascot/rig.test.ts, apps/desktop/tests/e2e/callback-eyes.test.ts, apps/desktop/src/lib/mascot/rig.ts]
stamp: 6fc7e7c643a8
---

# Reference rig (design source)

The approved wisp drawing lives in `developer-docs/design/mascot/final/rig.js` as a classic script; the app's `rig.ts` is a port that must render the same SVG.

## Why this shape

The design folder is where looks are approved, so a visual change is made here first and copied into the app. A script that also runs under Node lets a test load it with `vm` and compare output.

## Shape

- `developer-docs/design/mascot/final/rig.js:9` NEUTRAL, `developer-docs/design/mascot/final/rig.js:17` RANGES, `developer-docs/design/mascot/final/rig.js:25` EMOTIONS, `developer-docs/design/mascot/final/rig.js:46` route, `developer-docs/design/mascot/final/rig.js:321` render, `developer-docs/design/mascot/final/rig.js:436` gazeFor, `developer-docs/design/mascot/final/rig.js:442-444` ATTENTION and PERK.
- `developer-docs/design/mascot/final/rig.js:447-448` exports through `module.exports` when present, else `window.WispRig`.
- `developer-docs/design/mascot/final/export.mjs:5` loads rig.js via `createRequire`; `developer-docs/design/mascot/final/export.mjs:10-19` writes `composed.svg` and one SVG per layer into `export/<emotion>/<mode>/`.
- `developer-docs/design/mascot/final/rig.md:1` names the state: final 02 (draft 07). Its "What changed" and "Emotions" tables describe the look; they are not rules for code.
- The byte-identity check covers `STYLE` and `render` for every emotion, both modes and both LODs (`apps/desktop/tests/unit/lib/mascot/rig.test.ts:92-103`). It does not cover `ambient`, `route` or the params tables directly.

## Connected to

- **owns:** none
- **owned-by:** design process (`developer-docs/design/AGENTS.md`, read by the rule files, not by this card)
- **joins:** [rig](rig.md) (the port), [emotions](emotions.md) (same table, two copies), `music/spotify-callback` (its eye SVGs are rig output, `apps/desktop/tests/e2e/callback-eyes.test.ts:12-17`)
- **looks-like-but-is-not:** `baseline.js` next to it is final 01 for comparison; the app never loads it.

## If you change this

- **Hits:** `rig.js` first; then [rig](rig.md) and [emotions](emotions.md) in `apps/desktop/src/lib/mascot/rig.ts`; `apps/desktop/tests/unit/lib/mascot/rig.test.ts`; the eye SVGs regenerated with `UPDATE_EYES=1` (`apps/desktop/tests/e2e/callback-eyes.test.ts:15-16`) under `apps/desktop/src-tauri/assets/`; `export.mjs` output if the exports are shipped.
- **Does not hit:** `rig.ts` alone (the byte test fails); `wisp-instance` springs (they animate numbers, not the drawing).

## See

- Source: `developer-docs/design/mascot/final/rig.js`
- Rules: `apps/desktop/src/lib/mascot/AGENTS.md`
