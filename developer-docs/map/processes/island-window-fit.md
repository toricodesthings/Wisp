---
type: process
status: verified
description: Island content size flows to a fit command that resizes and places the one window, holding the peak until settled
consumes: [../objects/island/notch-sizes.md, ../objects/island/island-shell.md, ../objects/island/morph-springs.md]
produces: [../objects/island/island-window.md, ../objects/island/window-bridge.md]
cites: [apps/desktop/src/lib/platform/window.ts, apps/desktop/src/lib/island/Island.svelte, apps/desktop/src-tauri/src/island.rs, apps/desktop/src-tauri/src/lib.rs, apps/desktop/src-tauri/tauri.conf.json, apps/desktop/src/lib/island/notch.ts, apps/desktop/src-tauri/tests/island.rs]
stamp: be602d790f38
---

# Island window fit

The shell's target size becomes the Tauri window size through a `fit` command, so the window only ever covers the island and the glass stays on top of the desktop.

## Input → Movement → Output

The shell derives a stage size from the target and the held size. The stage element is observed; each change calls `fitSize`, which invokes `fit` with logical pixels. Rust converts to physical pixels, resizes and places the window top-centre, and shows it the first time.

## Why this shape

The window is never configured in `tauri.conf.json` (`apps/desktop/src-tauri/tauri.conf.json:13`); the UI sizes it. The held size stops the window shrinking mid-morph, which would clip the spring (`apps/desktop/src/lib/island/Island.svelte:515-522`).

## Steps

1. `stage` = `max(target, held)` per axis (`apps/desktop/src/lib/island/Island.svelte:510-513`); `held` only grows while the glass animates (`:515-522`) and is reset on settle (`:751-756`).
2. `<main>` has `{@attach fitWindow}` and `{@attach syncStage}` (`apps/desktop/src/lib/island/Island.svelte:845-846`); `syncStage` calls `fitSize(stage.width, stage.height)` (`:263-265`).
3. `fitSize` dedupes and invokes `fit` (`apps/desktop/src/lib/platform/window.ts:20-30`); `fitWindow` also observes resizes (`apps/desktop/src/lib/platform/window.ts:32-42`).
4. Rust `fit` (`apps/desktop/src-tauri/src/island.rs:161-186`): on Windows the work runs on the main thread: `place` with the new size (`SetWindowPos` in the Windows `set_bounds`, `apps/desktop/src-tauri/src/island.rs:100-132`, call at `:116`), then the first `show` and the backdrop mark.
5. Non-Windows: `set_size`, `set_position`, `set_always_on_top` (`apps/desktop/src-tauri/src/island.rs:100-132`).
6. Between fits, `keep_on_top` checks every 15 s, or sooner when forced by a wake, and re-places the window with `place(..., None)` only when `needs_reassert` says it moved (`apps/desktop/src-tauri/src/island.rs:758-795`, `needs_reassert` at `:741-751`).

## If you change this

- **Hits:** `island.rs` `fit`, `place`, `set_bounds`; `window.ts` `fitSize`, `fitWindow`; `Island.svelte` `stage`, `held`, `settle`; `notch.ts` sizes; `apps/desktop/src-tauri/tests/island.rs` (`fixed_stage_stays_screen_locked` and `top_center`).
- **Does not hit:** `tauri.conf.json` (keep the window config empty).

## See

- Objects: [island-window](../objects/island/island-window.md), [window-bridge](../objects/island/window-bridge.md), [notch-sizes](../objects/island/notch-sizes.md), [morph-springs](../objects/island/morph-springs.md)
- Source: `apps/desktop/src-tauri/src/island.rs`
