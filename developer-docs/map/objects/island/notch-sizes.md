---
type: object
cluster: island
universe: live # live | leftover | ghost
status: verified
description: The island's pixel sizes per state (NOTCH, wingsSize, glanceSize, open widths, radii, nav slots)
cites: [apps/desktop/src/lib/island/notch.ts, apps/desktop/src/lib/island/Island.svelte, apps/desktop/tests/unit/lib/island/notch.test.ts, apps/desktop/tests/integration/lib/island/notch.test.ts, apps/desktop/src-tauri/src/island.rs, apps/desktop/src/app.css, apps/desktop/src-tauri/src/backdrop.rs, apps/desktop/src-tauri/tauri.conf.json, apps/desktop/src/lib/ui/Tabs.svelte]
stamp: 58924a8b4e67
---

# Notch sizes

The constant table for every island state's width and height, the open-width rule, corner radii and horizon nav slots. CSS pixels, not physical pixels.

## Why this shape

Sizes are data, not CSS, because the window fit (Rust) and the mascot fit test both need the same numbers. Keeping them in one file lets `tests/unit/lib/island/notch.test.ts` check them against Rust and CSS.

## Shape

- `NOTCH` 104x44; `GLANCE` is the 200x84 minimum.
- `wingsSize(wing)` sizes the live pill and Peek: 96 for the eyes plus twice the wider wing (rounded up to 4) and 16 of padding.
- `glanceSize(text)` gives a Glance its text plus 20 each side, never under 200.
- `OPEN_WIDTH` horizon 768, vertical 380, notes 880.
- `RADIUS` notch 22, glance 28, open 40; `WISP_OPEN` 64.
- `NAV_SLOTS` horizon 6, vertical 2.
- `openWidth(layout, page)` returns 880 only for horizon Notes.
- The shell picks a target from these in `apps/desktop/src/lib/island/Island.svelte:500-514`, and the rest pill widens to `wingsSize` when live data exists (`apps/desktop/src/lib/island/Island.svelte:503`).
- Test guards: `apps/desktop/tests/unit/lib/island/notch.test.ts:39-41` (Home stage 736 + 2x16 = 768), `:43-47` (openWidth), `:49-51` (six tabs fit left of the Wisp at 768), `:53-59` (wingsSize), `:61-64` (glanceSize); `apps/desktop/tests/integration/lib/island/notch.test.ts:6-13` (the Rust `STAGE_W` equals the widest open width, the Mica source width matches, and the app.css Mica size uses it).
- Rust mirror: `STAGE_W` 880.0 and `STAGE_H` 680 in `apps/desktop/src-tauri/src/island.rs:19-21`.

## Connected to

- **owns:** nothing.
- **owned-by:** none; consumed by [island-shell](island-shell.md) and [island-shelf](island-shelf.md).
- **joins:** [island-window](island-window.md) (`STAGE_W` must cover the widest open width), [glass-tokens](glass-tokens.md) (the Mica `880px 560px` background size in `apps/desktop/src/app.css:330`).
- **looks-like-but-is-not:** the `size` prop on `Tabs` (`apps/desktop/src/lib/ui/Tabs.svelte`), which is a control size, not an island size.

## If you change this

- **Hits:** `notch.ts`; `apps/desktop/tests/unit/lib/island/notch.test.ts`; `island.rs` `STAGE_W` (if the widest open width changes); `apps/desktop/src-tauri/src/backdrop.rs` Mica source width (the test asserts it); `app.css` Mica size.
- **Does not hit:** `tauri.conf.json` (window size is never set there).

## See

- Source: `apps/desktop/src/lib/island/notch.ts`
- Rules: `apps/desktop/AGENTS.md`
