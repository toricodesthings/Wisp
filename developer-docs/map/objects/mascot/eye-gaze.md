---
type: object
cluster: mascot
universe: live # live | leftover | ghost
status: verified
description: How the pointer, and the desktop cursor stream, turn into eye gaze and when the stream runs
cites: [apps/desktop/src/lib/mascot/wisp.ts, apps/desktop/src/lib/mascot/rig.ts, apps/desktop/src/lib/island/Island.svelte, apps/desktop/src/lib/platform/window.ts, apps/desktop/src-tauri/src/island.rs, apps/desktop/tests/unit/lib/mascot/rig.test.ts, developer-docs/design/mascot/final/rig.js]
stamp: c137299ebaa3
---

# Eye gaze

The eyes look at the pointer. Inside the island, the webview's own pointer events feed them; outside it, the Rust shell streams the desktop cursor. A moving pointer is followed, and a still one is held loosely.

## Why this shape

"The eyes notice movement, not you": after 2.4 s still, gaze relaxes to 35 % of the way (ATTENTION), so there is no locked stare (`apps/desktop/src/lib/mascot/rig.ts:479`). The Rust side samples only while something wants it and sends only on change, to keep the machine light.

## Shape

- `apps/desktop/src/lib/mascot/wisp.ts:370-380` `look(x, y)`: stores the pointer, un-relaxes, restarts a 2.4 s settle timer (`apps/desktop/src/lib/mascot/wisp.ts:375`), then `retarget`.
- `apps/desktop/src/lib/mascot/wisp.ts:382-383` `pointermove` and `pointerleave` listeners feed `look`.
- `apps/desktop/src/lib/mascot/wisp.ts:196-213` `retarget`: offset from the element centre, `gazeFor`, track weight `state.track.t` times 0.35 when relaxed (`apps/desktop/src/lib/mascot/wisp.ts:201`).
- `apps/desktop/src/lib/mascot/rig.ts:474-477` `gazeFor`: normalises by 140 px (x) and 110 px (y), saturates, scales upward gaze by 0.62.
- `apps/desktop/src/lib/mascot/wisp.ts:325-329` `applyGaze`: moves `[data-gaze]` groups without rebuilding paths; `apps/desktop/src/lib/mascot/rig.ts:322` writes the factors.
- `apps/desktop/src-tauri/src/island.rs:141-143` `cursor_wanted`: follow on, island not hidden, display on.
- `apps/desktop/src-tauri/src/island.rs:507-540` `feed_cursor` thread: sends `[x, y]` over the channel when the cursor moves (`apps/desktop/src-tauri/src/island.rs:524-538`); polls every 33 ms, or 200 ms once still 300 ticks (`apps/desktop/src-tauri/src/island.rs:16-18`).
- `apps/desktop/src-tauri/src/island.rs:426-431` `subscribe_cursor`; `apps/desktop/src/lib/platform/window.ts:90-94` `onCursor`; `apps/desktop/src/lib/platform/window.ts:83-87` `followCursor`.
- `apps/desktop/src/lib/island/Island.svelte:346-351` `onCursor` calls `wispRef.look`, and wakes a sleepy wisp (`:349`).
- `apps/desktop/src/lib/island/Island.svelte:631-637` `wantsCursor`: follow, not calm, not fullscreen-hidden, display on, and the emotion tracks (`track` > 0) or idle past the drowsy threshold.
- `apps/desktop/src/lib/island/Island.svelte:241-243` pushes `wantsCursor` to Rust through `followCursor`.

## Connected to

- **owns:** none
- **owned-by:** [wisp-instance](wisp-instance.md) (gaze springs), [rig](rig.md) (`gazeFor`, ATTENTION)
- **joins:** `platform/window-bridge` (`onCursor`, `followCursor`); the Rust shell in `apps/desktop/src-tauri/src/island.rs`
- **looks-like-but-is-not:** the `perk` glow on pointer entry (`apps/desktop/src/lib/mascot/wisp.ts:276-291`); that lifts the eyes, it does not aim them.

## If you change this

- **Hits:** `apps/desktop/src/lib/mascot/wisp.ts` (`look`, `retarget`); `rig.ts` (`gazeFor`, ATTENTION) and `developer-docs/design/mascot/final/rig.js:436-444`; `apps/desktop/src-tauri/src/island.rs` (`feed_cursor`, `cursor_wanted`); `apps/desktop/src/lib/island/Island.svelte:610-616` gate; `apps/desktop/tests/unit/lib/mascot/rig.test.ts:34`.
- **Does not hit:** `track` in EMOTIONS (it is a weight the gaze uses, edited in [emotions](emotions.md)); the Customize "Attention" slider (it edits the `track` param of the face).

## See

- Source: `apps/desktop/src/lib/mascot/wisp.ts`, `apps/desktop/src-tauri/src/island.rs`
- Rules: `apps/desktop/src-tauri/AGENTS.md`, `apps/desktop/src/lib/mascot/AGENTS.md`
