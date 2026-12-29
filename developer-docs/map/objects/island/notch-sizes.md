---
type: object
cluster: island
universe: live # live | leftover | ghost
status: verified
description: The island's pixel sizes per state (NOTCH, LIVE, PEEK, GLANCE, open widths, radii, nav slots)
cites: [apps/desktop/src/lib/island/notch.ts, apps/desktop/src/lib/island/Island.svelte, apps/desktop/tests/unit/lib/island/notch.test.ts, apps/desktop/tests/integration/lib/island/notch.test.ts, apps/desktop/src-tauri/src/island.rs, apps/desktop/src/app.css, apps/desktop/src-tauri/src/backdrop.rs, apps/desktop/src-tauri/tauri.conf.json, apps/desktop/src/lib/ui/Tabs.svelte]
stamp: ef797bc0aff8
---

# Notch sizes

The constant table for every island state's width and height, the open-width rule, corner radii and horizon nav slots. CSS pixels, not physical pixels.

## Why this shape

Sizes are data, not CSS, because the window fit (Rust) and the mascot fit test both need the same numbers. Keeping them in one file lets `tests/unit/lib/island/notch.test.ts` check them against Rust and CSS.

## Shape

- `NOTCH` 104x44, `LIVE` 220x44, `PEEK` 300x44, `GLANCE` 200x84 (`apps/desktop/src/lib/island/notch.ts:4-7`).
- `OPEN_WIDTH` horizon 768, vertical 380, notes 880 (`apps/desktop/src/lib/island/notch.ts:8`).
- `RADIUS` notch 18, glance 24, open 34 (`apps/desktop/src/lib/island/notch.ts:9`); `WISP_OPEN` 64 (`apps/desktop/src/lib/island/notch.ts:10`).
- `NAV_SLOTS` horizon 6, vertical 2 (`apps/desktop/src/lib/island/notch.ts:11`).
- `openWidth(layout, page)` returns 880 only for horizon Notes (`apps/desktop/src/lib/island/notch.ts:13-14`).
- The shell picks a target from these in `apps/desktop/src/lib/island/Island.svelte:497-511`, and the rest pill widens to LIVE when live data exists (`apps/desktop/src/lib/island/Island.svelte:500`).
- Test guards: `apps/desktop/tests/unit/lib/island/notch.test.ts:39-40` (Home stage 736 + 2x16 = 768), `:6-13` (the Rust `STAGE_W` equals the widest open width, the Mica source width matches, and the app.css Mica size uses it), `:53-57` (openWidth), `:59-60` (six tabs fit left of the Wisp at 768).
- Rust mirror: `STAGE_W` 880.0 and `STAGE_H` 680 in `apps/desktop/src-tauri/src/island.rs:19-21`.

## Connected to

- **owns:** nothing.
- **owned-by:** none; consumed by [island-shell](island-shell.md) and [island-shelf](island-shelf.md).
- **joins:** [island-window](island-window.md) (`STAGE_W` must cover the widest open width), [glass-tokens](glass-tokens.md) (the Mica `880px 560px` background size in `apps/desktop/src/app.css:320`).
- **looks-like-but-is-not:** the `size` prop on `Tabs` (`apps/desktop/src/lib/ui/Tabs.svelte`), which is a control size, not an island size.

## If you change this

- **Hits:** `notch.ts`; `apps/desktop/tests/unit/lib/island/notch.test.ts`; `island.rs` `STAGE_W` (if the widest open width changes); `apps/desktop/src-tauri/src/backdrop.rs` Mica source width (the test asserts it); `app.css` Mica size.
- **Does not hit:** `tauri.conf.json` (window size is never set there).

## See

- Source: `apps/desktop/src/lib/island/notch.ts`
- Rules: `apps/desktop/AGENTS.md`
