---
type: object
cluster: island
universe: live # live | leftover | ghost
status: verified
description: Streams the desktop cursor to the eyes through a Channel, parked unless follow, shown and display-on
cites: [apps/desktop/src-tauri/src/island.rs, apps/desktop/src-tauri/src/lib.rs, apps/desktop/src/lib/platform/window.ts, apps/desktop/src/lib/island/Island.svelte, apps/desktop/src-tauri/tests/island.rs]
stamp: e49449cf2902
---

# Cursor follow

The eyes track the desktop pointer, not just the pointer over the island. Rust samples the cursor and pushes it over a Tauri `Channel`; the sampler parks itself whenever following would be wasted work.

## Why this shape

The webview only sees the pointer when it is over the island, so the desktop cursor must come from Rust. The sampler must cost near zero when nobody is looking: it sleeps on a condvar when the gate is closed and slows down when the pointer rests.

## Shape

- Gate `cursor_wanted()` = `FOLLOW && !HIDDEN && DISPLAY_ON` (`apps/desktop/src-tauri/src/island.rs:141-143`).
- `follow_cursor(on)` sets `FOLLOW` and wakes the sampler (`apps/desktop/src-tauri/src/island.rs:419-423`).
- `subscribe_cursor(channel)` stores the channel in `CursorSink` (`apps/desktop/src-tauri/src/island.rs:425-430`; state at `:29`).
- `feed_cursor` (`apps/desktop/src-tauri/src/island.rs:506-538`): parks on `CURSOR_WAKE` while the gate is shut; otherwise sleeps `cursor_poll_ms(still)` and sends `[x, y]` in CSS px only when the cursor or origin changed.
- Poll rate: 33 ms while moving, 200 ms after 300 still ticks (`apps/desktop/src-tauri/src/island.rs:16-18`, `:47-53`).
- Windows sampler reads `GetCursorPos` and cached origin/DPI from `STAGE` (`apps/desktop/src-tauri/src/island.rs:442-502`); other platforms use `cursor_position` (`apps/desktop/src-tauri/src/island.rs:495-504`).
- UI: `followCursor` (`apps/desktop/src/lib/platform/window.ts:83-88`); `onCursor` (`apps/desktop/src/lib/platform/window.ts:90-99`) creates the channel. Its cleanup only clears `onmessage`; no unsubscribe command exists.
- Shell: `wantsCursor` (`apps/desktop/src/lib/island/Island.svelte:626-632`) gates `follow_cursor`; `onCursor` drives `wispRef.look` (`apps/desktop/src/lib/island/Island.svelte:342-347`).
- Test: `apps/desktop/src-tauri/tests/island.rs:70` (sampler slows after ten still seconds).

## Connected to

- **owns:** the sampler thread started in `lib.rs` setup.
- **owned-by:** [island-window](island-window.md) (`feed_cursor` is called from `setup`, `apps/desktop/src-tauri/src/lib.rs:220`).
- **joins:** [window-bridge](window-bridge.md) (`follow_cursor`, `subscribe_cursor`), [island-shell](island-shell.md) (`wantsCursor`), `mascot/wisp` (`look`).
- **looks-like-but-is-not:** the pointer-over-island events (`onpointerenter`) on the glass, which do not carry desktop coordinates.

## If you change this

- **Hits:** `feed_cursor` and gate functions; `follow_cursor` / `subscribe_cursor` names in `lib.rs` and `window.ts`; `wantsCursor` in `Island.svelte`; `apps/desktop/src-tauri/tests/island.rs`.
- **Does not hit:** the mascot's look maths in `mascot/`.

## See

- Source: `apps/desktop/src-tauri/src/island.rs`
- Rules: `apps/desktop/src-tauri/AGENTS.md`
