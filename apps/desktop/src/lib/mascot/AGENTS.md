# mascot — the wisp's eyes

This folder implements `developer-docs/MASCOT.md`.

- Change the reference rig (`developer-docs/design/mascot/final/rig.js`) first, following `developer-docs/design/AGENTS.md`; `rig.ts` must render byte-identically to it.
- `face.ts` feeds the resting-face overrides (`settings.face`, set in Customize) to `createWisp` as `base`, which every emotion is drawn on.
