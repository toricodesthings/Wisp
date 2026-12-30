---
type: object
cluster: island
universe: live # live | leftover | ghost
status: verified
description: The one Tauri window "main": placement, topmost, fit-to-content, fullscreen hide (Rust)
cites: [apps/desktop/src-tauri/src/island.rs, apps/desktop/src-tauri/src/lib.rs, apps/desktop/src-tauri/tauri.conf.json, apps/desktop/src-tauri/capabilities/default.json, apps/desktop/src/lib/platform/window.ts, apps/desktop/src-tauri/tests/island.rs]
stamp: 03500e14b967
---

# Island window

The island is a single borderless, transparent, always-on-top Tauri window named `main`, created and placed entirely in Rust. The product word is "island"; the code word for the window is `main` (`apps/desktop/src-tauri/src/island.rs:707`).

## Why this shape

The window is never sized in config: `tauri.conf.json` declares `"windows": []` (`apps/desktop/src-tauri/tauri.conf.json:13`), so the UI asks for its size through the `fit` command and Rust places it top-centre. Placement and topmost are re-asserted by a poller because Windows buries or moves non-activating windows without an event.

## Shape

- `create` builds the window hidden, unfocused, not focusable, skip-taskbar, transparent, `.resizable(cfg!(target_os = "linux"))` (`apps/desktop/src-tauri/src/island.rs:706-719`). On Windows it starts at `STAGE_W` x `STAGE_H` and installs the fixed-stage subclass (`apps/desktop/src-tauri/src/island.rs:720-726`).
- `fit` (`apps/desktop/src-tauri/src/island.rs:161-186`) turns logical px into physical px, then `place` and `show` once (`FIRST_SHOW`). On Windows the work runs on the main thread.
- `place`/`set_bounds` (`apps/desktop/src-tauri/src/island.rs:92-132`): Windows uses `SetWindowPos` with `HWND_TOPMOST`; other platforms use `set_size`/`set_position`/`set_always_on_top`.
- `keep_on_top` (`apps/desktop/src-tauri/src/island.rs:758-795`) is a thread that wakes on `TOPMOST_WAKE` or every `POLL_EVERY` 2 s (`apps/desktop/src-tauri/src/island.rs:14`). It hides the window when `should_hide` says a fullscreen-like state is active (`apps/desktop/src-tauri/src/island.rs:72-74`, states 2-4), emits `fullscreen`, and every `REASSERT_EVERY` 15 s (`apps/desktop/src-tauri/src/island.rs:15`, `802-808`) re-places it only if `needs_reassert` says it moved.
- Hiding, showing and display power report to `power::update` (`apps/desktop/src-tauri/src/island.rs:779`) before the window or an event moves; `apps/desktop/src-tauri/src/power.rs` suspends the page 3 s after Wisp goes unseen.
- `HideFullscreen` defaults to `true` (`apps/desktop/src-tauri/src/lib.rs:120`), so fullscreen hiding is on until the UI sets it.
- `top_center` (`apps/desktop/src-tauri/src/island.rs:39-41`) is the placement formula.

## Connected to

- **owns:** none. **drives:** the flow [island-window-fit](../../processes/island-window-fit.md).
- **owned-by:** `apps/desktop/src-tauri/src/lib.rs:227-243` (`setup` calls `island::create`, `feed_cursor`, `keep_on_top`).
- **joins:** [window-bridge](window-bridge.md) (`fit`, `focus`, `set_hide_fullscreen` invokes; `fullscreen` event), [desktop-watchers](desktop-watchers.md), [cursor-follow](cursor-follow.md).
- **looks-like-but-is-not:** the Tauri `WebviewWindow` config in `tauri.conf.json` (empty by rule). The window size is `island-shell`'s job, not the config's.

## If you change this

- **Hits:** `apps/desktop/src-tauri/src/island.rs` (constants, `fit`, `keep_on_top`); `apps/desktop/src-tauri/tests/island.rs` (`top_center`, `should_hide`); `window-bridge` invokes; `lib.rs` handler list.
- **Does not hit:** `apps/desktop/src-tauri/tauri.conf.json` (keep `windows` empty).

## See

- Source: `apps/desktop/src-tauri/src/island.rs`
- Rules: `apps/desktop/src-tauri/AGENTS.md`
