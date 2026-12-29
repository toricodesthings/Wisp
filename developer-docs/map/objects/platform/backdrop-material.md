---
type: object
cluster: platform
universe: live # live | leftover | ghost
status: verified
description: The island's glass backdrop: live Windows blur, or a generated Mica image, and transparency state
cites: [apps/desktop/src-tauri/src/backdrop.rs, apps/desktop/src/lib/platform/backdrop.ts, apps/desktop/src/lib/island/Island.svelte, apps/desktop/src-tauri/src/lib.rs, apps/desktop/src-tauri/src/island.rs, apps/desktop/src-tauri/tests/backdrop.rs]
stamp: f03a7ae07a46
---

# Backdrop material

The glass behind the island comes from `backdrop.rs`. On Windows it is a live Composition blur where the system allows it. Otherwise it is a Mica-like image generated from the wallpaper, which the UI sets as CSS variables. The Rust side also reads the OS transparency setting. Off Windows it returns an empty snapshot.

## Why this shape

The live blur is chosen once at init when the compositor can host it (`init_live`, `apps/desktop/src-tauri/src/backdrop.rs:1395`). Otherwise the backend hands the UI a static dark and light image pair, generated from the wallpaper. Live-wallpaper detection runs only when the live blur is off (`apps/desktop/src-tauri/src/backdrop.rs:1396`).

## Shape

- Constants: Mica source and texture sizes and blur radius (`apps/desktop/src-tauri/src/backdrop.rs:4-8`). Clip radius and blur sigma helpers (`apps/desktop/src-tauri/src/backdrop.rs:22-28`).
- `should_show_backdrop` (`apps/desktop/src-tauri/src/backdrop.rs:30`): shown only when the window is visible, active and not hidden for fullscreen.
- `apply_mica_material` (`apps/desktop/src-tauri/src/backdrop.rs:194-235`): luminance pulled toward a target per mode, chroma kept, then a tint blended in. Dark and light use separate constants (`:195-211`).
- Wallpaper sampling for the fallback: `sample_primary_wallpaper` (`apps/desktop/src-tauri/src/backdrop.rs:1181`) blurs a 96×64 texture (`:1202`) and runs it through `apply_mica_material` for dark and light (`:1203-1209`).
- Live path: `try_create_live_backdrop` (`apps/desktop/src-tauri/src/backdrop.rs:658`), `init_live` (`:773`), refraction brush with a D2D fallback that logs a warning (`:627`, `:705`).
- Live wallpaper detection: `has_live_wallpaper` (`:999`), `is_live_wallpaper_exe` (`:241`).
- Transparency: `query_transparency` reads `UISettings.AdvancedEffectsEnabled`, defaulting to on (`:976-980`).
- Change watcher: `watch_changes` (`:1311`) emits `"backdrop"` (`:1253`, `:1302`).
- Commands: `backdrop_state` (`apps/desktop/src-tauri/src/backdrop.rs:1421`), `backdrop_update` (`:1454`). `init` (`:1392`) runs from `apps/desktop/src-tauri/src/lib.rs:221`.
- Frontend: `apps/desktop/src/lib/platform/backdrop.ts:23-44` wraps the commands and the `"backdrop"` event. `Island.svelte` calls `updateBackdrop` with the island's size and radius (`apps/desktop/src/lib/island/Island.svelte:304-311`), applies the Mica URLs to `--mica-dark` and `--mica-light` (`:274-281`), and subscribes to changes (`:325-327`).
- Tests: `tests/backdrop.rs` checks the WCAG bounds of `apply_mica_material` (`:99`) and the live-wallpaper detection (`:122`).

## Connected to

- **owns:** none
- **owned-by:** none
- **joins:** the island window (`apps/desktop/src-tauri/src/island.rs:118-120`, `:173`, `:226`, `:641`) calls `sync_bounds`, `restack`, `mark_shown`, `notify_monitor_check`, so the backdrop follows the window. The island cluster owns the window.
- **looks-like-but-is-not:** the `glass` utility in `app.css`. That is styling. This card is the material's source image and state.

## If you change this

- **Hits:** `backdrop.rs`; `platform/backdrop.ts` (`BackdropSnapshot` must match the serde camelCase fields); `Island.svelte` `syncBackdrop` (`:308-316`) if you change the snapshot; `tests/backdrop.rs`; `island.rs` calls if you change bounds.
- **Does not hit:** `tauri.conf.json`. The window is not sized or styled there (the rule lives in `apps/desktop/AGENTS.md`).

## See

- Source: `apps/desktop/src-tauri/src/backdrop.rs`, `apps/desktop/src/lib/platform/backdrop.ts`
- Rules: `apps/desktop/src-tauri/AGENTS.md`
