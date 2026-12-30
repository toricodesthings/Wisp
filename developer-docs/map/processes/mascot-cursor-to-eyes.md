---
type: process
status: verified
description: The desktop cursor is sampled in Rust, streamed to the island, and turned into eye gaze
consumes: [../objects/mascot/eye-gaze.md, ../objects/mascot/wisp-instance.md, ../objects/mascot/rig.md]
produces: [../objects/mascot/wisp-instance.md]
cites: [apps/desktop/src-tauri/src/island.rs, apps/desktop/src/lib/platform/window.ts, apps/desktop/src/lib/island/Island.svelte, apps/desktop/src/lib/mascot/wisp.ts, apps/desktop/src/lib/mascot/rig.ts, apps/desktop/tests/unit/lib/mascot/rig.test.ts]
stamp: 61c2d3fb2d3f
---

# Cursor to eyes

The shell samples the desktop cursor only while the eyes want it, and the island turns each new position into a gaze target that the eyes spring toward.

## Input → Movement → Output

A Rust thread reads the cursor and sends `[x, y]` on a channel when it moves. Island's `onCursor` passes it to `wisp.look`, which aims the gaze with `gazeFor`. The gaze springs move the pupils, and `applyGaze` translates the groups without redrawing paths.

## Why this shape

Polling only when wanted, and slowing when still, keeps the machine light (manifesto law 3). Sending only on change avoids redraws. Pointer events inside the webview cover the island itself, so the Rust stream is needed only outside it.

## Steps

1. Gate: `apps/desktop/src-tauri/src/island.rs:141-143` `cursor_wanted`; frontend gate `apps/desktop/src/lib/island/Island.svelte:626-632`, pushed by `apps/desktop/src/lib/island/Island.svelte:239` through `apps/desktop/src/lib/platform/window.ts:83-87`.
2. Sample and send: `apps/desktop/src-tauri/src/island.rs:507-537` `feed_cursor`, with `apps/desktop/src-tauri/src/island.rs:16-18` poll rates and `apps/desktop/src-tauri/src/island.rs:523-535` send-on-change.
3. Receive: `apps/desktop/src/lib/platform/window.ts:90-94` `onCursor` (channel from `apps/desktop/src-tauri/src/island.rs:426-430`).
4. Look: `apps/desktop/src/lib/island/Island.svelte:342-347` → `apps/desktop/src/lib/mascot/wisp.ts:371-381` `look`, settle timer `apps/desktop/src/lib/mascot/wisp.ts:374-379`.
5. Aim: `apps/desktop/src/lib/mascot/wisp.ts:196-213` `retarget` → `apps/desktop/src/lib/mascot/rig.ts:474-477` `gazeFor`.
6. Move: `apps/desktop/src/lib/mascot/wisp.ts:347` gaze spring; `apps/desktop/src/lib/mascot/wisp.ts:325-329` `applyGaze`.

## If you change this

- **Hits:** `island.rs` (`feed_cursor`, `cursor_wanted`, rates); `platform/window.ts`; `apps/desktop/src/lib/island/Island.svelte:342-347` and `:626-632`; `wisp.ts` `look`/`retarget`; `rig.ts` `gazeFor`/ATTENTION; `apps/desktop/tests/unit/lib/mascot/rig.test.ts:40`.
- **Does not hit:** expressions and mood ladder (cursor changes gaze, not emotion; the one exception is that a cursor move resets sleepy idle at `apps/desktop/src/lib/island/Island.svelte:345`).

## See

- Objects: [eye-gaze](../objects/mascot/eye-gaze.md), [wisp-instance](../objects/mascot/wisp-instance.md), [rig](../objects/mascot/rig.md)
- Source: `apps/desktop/src-tauri/src/island.rs`
