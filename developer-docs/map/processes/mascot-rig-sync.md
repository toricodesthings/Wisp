---
type: process
status: verified
description: A rig change goes from the design folder into rig.ts, the tests and the Spotify callback eyes
consumes: [../objects/mascot/reference-rig.md, ../objects/mascot/rig.md]
produces: [../objects/mascot/rig.md, ../objects/mascot/reference-rig.md]
cites: [developer-docs/design/mascot/final/rig.js, developer-docs/design/mascot/final/export.mjs, apps/desktop/src/lib/mascot/rig.ts, apps/desktop/tests/unit/lib/mascot/rig.test.ts, apps/desktop/tests/e2e/callback-eyes.test.ts, apps/desktop/src-tauri/src/spotify.rs, apps/desktop/src-tauri/assets/eyes-happy.svg, apps/desktop/src-tauri/assets/eyes-neutral.svg, apps/desktop/src-tauri/src/oauth.rs]
stamp: 041f14f15b8f
---

# Rig sync (design to app)

A look is approved in the design folder first, then ported by hand into `rig.ts`, and two tests check the port.

## Input → Movement → Output

An edit to `rig.js` (EMOTIONS, render or STYLE) is copied into `rig.ts`. `tests/unit/lib/mascot/rig.test.ts` then compares the two renders byte for byte. If the callback eyes change, `UPDATE_EYES=1` rewrites the SVG assets that `oauth.rs` embeds.

## Why this shape

The design script runs in a browser and in Node, so the approved look is testable outside the app. A hand port with a byte test catches drift that a reviewer would miss.

## Steps

1. Edit the design: `developer-docs/design/mascot/final/rig.js` (and `rig.md`), per `developer-docs/design/AGENTS.md`.
2. Regenerate exports if shipped: `developer-docs/design/mascot/final/export.mjs:10-19`.
3. Port: `apps/desktop/src/lib/mascot/rig.ts` (same names and values).
4. Byte check: `apps/desktop/tests/unit/lib/mascot/rig.test.ts:92-103` (`STYLE` and `render`, all emotions, both modes and LODs).
5. Callback eyes: `apps/desktop/tests/e2e/callback-eyes.test.ts:12-17` writes `apps/desktop/src-tauri/assets/eyes-happy.svg` and `eyes-neutral.svg` under `UPDATE_EYES=1`; `apps/desktop/src-tauri/src/oauth.rs:142-143` embeds them.

## If you change this

- **Hits:** the design `rig.js`, `rig.md`; `rig.ts`; `tests/unit/lib/mascot/rig.test.ts`; `tests/e2e/callback-eyes.test.ts` and the two SVG assets; `oauth.rs` only if the asset names change.
- **Does not hit:** the Svelte wrapper and the mood logic; the island's CSS tokens.

## See

- Objects: [reference-rig](../objects/mascot/reference-rig.md), [rig](../objects/mascot/rig.md), [emotions](../objects/mascot/emotions.md)
- Source: `developer-docs/design/mascot/final/rig.js`, `apps/desktop/src/lib/mascot/rig.ts`
