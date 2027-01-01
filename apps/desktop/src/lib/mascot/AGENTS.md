# mascot — the wisp's eyes

Owns the eyes rig and its moods, implementing `developer-docs/MASCOT.md`; never reads app data or draws island chrome, so the rig stays an offline piece that any surface can mount.

- Edit `developer-docs/design/mascot/final/rig.js` first per `developer-docs/design/AGENTS.md`, then port the change to `rig.ts`, the typed version, so both render the same SVG (`tests/unit/lib/mascot/rig.test.ts` compares their output).
- `face.ts` passes `settings.face` overrides to `createWisp` as `base` under every emotion.
