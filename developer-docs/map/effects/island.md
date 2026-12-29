---
title: Island effects
description: What a change to island sizes, springs, Tauri names, window rules or tokens reaches
---

# Island effects

Risky changes in the island cluster and what each one reaches first. Hits are first-order only.

| If you change | Open these cards | First-order hits |
| --- | --- | --- |
| A size in `NOTCH`, `LIVE`, `PEEK`, `GLANCE` or `OPEN_WIDTH` (`apps/desktop/src/lib/island/notch.ts`) | [notch-sizes](../objects/island/notch-sizes.md), [island-shell](../objects/island/island-shell.md), [island-window-fit](../processes/island-window-fit.md) | `notch.ts`; `apps/desktop/tests/unit/lib/island/notch.test.ts`; `STAGE_W` in `apps/desktop/src-tauri/src/island.rs` when the widest open width moves; Mica size in `apps/desktop/src/app.css` and `MICA_SRC_W` in `backdrop.rs` (asserted by the same test) |
| The widest open width (880 notes) | [notch-sizes](../objects/island/notch-sizes.md), [island-window](../objects/island/island-window.md), [glass-tokens](../objects/island/glass-tokens.md) | `STAGE_W` and `MICA_SRC_W` in Rust; `app.css` Mica `880px 560px`; `tests/integration/lib/island/notch.test.ts` |
| `--ease-unfold` or `--ease-fold` curves (`apps/desktop/src/app.css`) | [morph-springs](../objects/island/morph-springs.md), [live-pill](../objects/island/live-pill.md) | `apps/desktop/tests/unit/app.test.ts` bounds; `Island.svelte` `.island` transitions; `settle` and `row` utilities |
| The `held` size logic or `settle` (`apps/desktop/src/lib/island/Island.svelte`) | [morph-springs](../objects/island/morph-springs.md), [island-window-fit](../processes/island-window-fit.md) | window clipping mid-morph; `Island.svelte` close unmount timer |
| A Tauri command name (`fit`, `focus`, `watch_outside`, `watch_typing`, `follow_cursor`, `subscribe_cursor`, `set_hide_fullscreen`, `idle_seconds`, `autostart`, `quit`) | [window-bridge](../objects/island/window-bridge.md), [island-window](../objects/island/island-window.md) | the Rust `fn` in `island.rs` or `controls.rs`; the handler entry in `apps/desktop/src-tauri/src/lib.rs`; the `invoke` string in `apps/desktop/src/lib/platform/window.ts` |
| A Tauri event name (`toggle`, `outside`, `desktop-typing`, `display-power`, `fullscreen`) | [window-bridge](../objects/island/window-bridge.md), [desktop-watchers](../objects/island/desktop-watchers.md), [tray-and-hotkey](../objects/island/tray-and-hotkey.md) | Rust `emit`/`emit_to` (`controls.rs`, `island.rs`); `listen` in `window.ts`; `Island.svelte` handlers |
| The `HOTKEY` string (`apps/desktop/src-tauri/src/controls.rs`) | [tray-and-hotkey](../objects/island/tray-and-hotkey.md) | the tray accelerator (`controls.rs`); `apps/desktop/src-tauri/tests/controls.rs` |
| Window rules in `island.rs` (topmost, placement, fullscreen hide, `keep_on_top` poll) | [island-window](../objects/island/island-window.md), [island-window-fit](../processes/island-window-fit.md) | `apps/desktop/src-tauri/tests/island.rs`; verify on Windows with `pnpm dev:windows` |
| The default of `HideFullscreen` (`apps/desktop/src-tauri/src/lib.rs`) | [island-window](../objects/island/island-window.md) | `should_hide` (`island.rs`); `Island.svelte` `fullscreenHidden` |
| `apps/desktop/src-tauri/tauri.conf.json` `windows` or capabilities (`apps/desktop/src-tauri/capabilities/default.json`) | [island-window](../objects/island/island-window.md), [window-bridge](../objects/island/window-bridge.md) | the window is created in `island.rs` and must stay out of config; capability lists core permissions only |
| Cursor sampler constants (`apps/desktop/src-tauri/src/island.rs`) or gate | [cursor-follow](../objects/island/cursor-follow.md) | `apps/desktop/src-tauri/tests/island.rs`; `wantsCursor` in `Island.svelte` |
| Watcher gating (`settings.expressions` for typing, `isOpen` for outside) | [desktop-watchers](../objects/island/desktop-watchers.md) | `Island.svelte`; `island.rs` hook start and stop |
| Peek or live priority (`apps/desktop/src/lib/island/peek.ts`) | [peek-preview](../objects/island/peek-preview.md), [live-pill](../objects/island/live-pill.md) | `apps/desktop/tests/unit/lib/island/peek.test.ts` |
| Island transitions in `state.ts` | [island-state-machine](../objects/island/island-state-machine.md), [island-open-close](../processes/island-open-close.md) | `apps/desktop/tests/unit/lib/island/state.test.ts`; `Island.svelte` `dispatch` |
| Page set or page ids (`LOADERS`, `Page`, `MODULE_TABS`) | [page-warm-loading](../objects/island/page-warm-loading.md), [island-shelf](../objects/island/island-shelf.md) | the open shell branches (`Island.svelte`); `apps/desktop/src/lib/island/modules.ts`; `apps/desktop/tests/unit/lib/island/state.test.ts` |
| `align.ts` wing math | [island-shelf](../objects/island/island-shelf.md) | `apps/desktop/tests/unit/lib/island/align.test.ts` |
| Tokens or glass utilities in `app.css` | [glass-tokens](../objects/island/glass-tokens.md) | `apps/desktop/tests/unit/app.test.ts`; every component using `glass`, `float`, `row`, `orb` or `toggle` |
| The global hotkey or tray menu toggle | [island-toggle-hotkey](../processes/island-toggle-hotkey.md) | `Island.svelte` `onToggle` grace |
