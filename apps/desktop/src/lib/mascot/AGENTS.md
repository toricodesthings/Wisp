# mascot — the wisp's eyes

Implements `developer-docs/MASCOT.md`.

- Edit `developer-docs/design/mascot/final/rig.js` first per `developer-docs/design/AGENTS.md`, then match `rig.ts` byte for byte (`tests/unit/lib/mascot/rig.test.ts` checks parity).
- `face.ts` passes `settings.face` overrides to `createWisp` as `base` under every emotion.
