---
type: object
cluster: island
universe: live # live | leftover | ghost
status: verified
description: app.css colour tokens and the glass, float, orb, row and toggle utilities the island is drawn with
cites: [apps/desktop/src/app.css, apps/desktop/src/lib/island/Island.svelte, apps/desktop/tests/unit/app.test.ts]
stamp: 935600bc8c9a
---

# Glass tokens

The design tokens in `app.css` and the utilities that draw the island's glass and its floating surfaces. Colour values are CSS custom properties; the glass material changes with the Mica state set on the root element.

## Why this shape

The island's look must follow the system: light and dark themes, Mica on or off, reduced transparency and forced colours. Those switches are data attributes on `:root`, so one set of utilities covers every state and no component restyles the glass.

## Shape

- Dark defaults in `:root` (`apps/desktop/src/app.css:85-118`): `--ink`, `--accent` (`:99`), `--glass-fill`, `--glass-live`, `--glass-fallback`, `--glass-glow` (`:106`), `--surface-menu` (`:117`), `--shadow-float` (`:118`).
- Light overrides (`apps/desktop/src/app.css:192-201`, inside the `prefers-color-scheme: light` block at `:177`): `--glass-edge`, `--mica-image` (`:195`), `--item`, `--surface-menu`, `--shadow-float`.
- `glass` utility (`apps/desktop/src/app.css:286`; its sheen and glow are cropped to where they show, because the island repaints them each unfolding frame) with Mica states: `data-mica="live"` (`:300-306`), `"on"` (`:308-322`), `"off"` (`:324-330`), and `data-preview` (`:332-340`).
- `float` utility (`apps/desktop/src/app.css:342-350`): menus and tooltips; `orb` (`:378-385`): round icon wells; `row` (`:387-400`): hover rows, with reduced-motion and calm overrides; `toggle` (`:459`) with its own reduced-motion and calm rules (`:518-528`).
- Reduced transparency and forced colours swap glass for `--glass-fallback` with no backdrop filter (`apps/desktop/src/app.css:352-362`).
- Accent: `Island.svelte` writes `--accent`, `--accent-ink`, `--accent-soft`, `--glass-glow` inline when `matchAccent` is on and removes them otherwise (`apps/desktop/src/lib/island/Island.svelte:217-232`).
- Test: `apps/desktop/tests/unit/app.test.ts:88-108` (every colour token defined in both themes; chrome colours are neutral).
- Springs live in this file too: see [morph-springs](morph-springs.md).

## Connected to

- **owns:** the glass utilities and the island tokens.
- **owned-by:** the `tori-design` system for token values; this file applies them (see `apps/desktop/AGENTS.md`).
- **joins:** [island-shell](island-shell.md) (classes and inline accent), [notch-sizes](notch-sizes.md) (Mica size `880px 560px`, `apps/desktop/src/app.css:320`), `platform/backdrop` (sets `--mica-dark`/`--mica-light` in `apps/desktop/src/lib/island/Island.svelte:314-320`).
- **looks-like-but-is-not:** `tori-design` itself, the source of the design system, which is a separate repo and plugin.

## If you change this

- **Hits:** `app.css` tokens and utilities; `apps/desktop/tests/unit/app.test.ts`; `Island.svelte` `syncAccent` and `syncBackdrop`; every component that uses `glass`, `float`, `row`, `orb`, `toggle`.
- **Does not hit:** the Rust backdrop code, unless the Mica source size changes (see notch-sizes).

## See

- Source: `apps/desktop/src/app.css`
- Rules: `apps/desktop/AGENTS.md`
