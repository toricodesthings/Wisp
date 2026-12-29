---
type: object
cluster: island
universe: live # live | leftover | ghost
status: verified
description: app.css colour tokens and the glass, float, orb, row and toggle utilities the island is drawn with
cites: [apps/desktop/src/app.css, apps/desktop/src/lib/island/Island.svelte, apps/desktop/tests/unit/app.test.ts]
stamp: 8996685afab0
---

# Glass tokens

The design tokens in `app.css` and the utilities that draw the island's glass and its floating surfaces. Colour values are CSS custom properties; the glass material changes with the Mica state set on the root element.

## Why this shape

The island's look must follow the system: light and dark themes, Mica on or off, reduced transparency and forced colours. Those switches are data attributes on `:root`, so one set of utilities covers every state and no component restyles the glass.

## Shape

- Dark defaults in `:root` (`apps/desktop/src/app.css:85-118`): `--ink`, `--accent` (`:102`), `--glass-fill`, `--glass-live`, `--glass-fallback`, `--glass-glow` (`:109`), `--surface-menu` (`:120`), `--shadow-float` (`:121`).
- Light overrides (`apps/desktop/src/app.css:196-205`, inside the `prefers-color-scheme: light` block at `:180`): `--glass-edge`, `--mica-image` (`:199`), `--item`, `--surface-menu`, `--shadow-float`.
- `glass` utility (`apps/desktop/src/app.css:290`; its sheen and glow are cropped to where they show, because the island repaints them each unfolding frame) with Mica states: `data-mica="live"` (`:304-306`), `"on"` (`:308-322`), `"off"` (`:324-326`), and `data-preview` (`:328-331`).
- `float` utility (`apps/desktop/src/app.css:333-341`): menus and tooltips; `orb` (`:366-373`): round icon wells; `row` (`:375-388`): hover rows, with reduced-motion and calm overrides; `toggle` (`:507`) with its own reduced-motion and calm rules (`:566-576`).
- Reduced transparency and forced colours swap glass for `--glass-fallback` with no backdrop filter (`apps/desktop/src/app.css:343-349`).
- Accent: `Island.svelte` writes `--accent`, `--accent-ink`, `--accent-soft`, `--glass-glow` inline when `matchAccent` is on and removes them otherwise (`apps/desktop/src/lib/island/Island.svelte:216-231`).
- Test: `apps/desktop/tests/unit/app.test.ts:88-108` (every colour token defined in both themes; chrome colours are neutral).
- Springs live in this file too: see [morph-springs](morph-springs.md).

## Connected to

- **owns:** the glass utilities and the island tokens.
- **owned-by:** the `tori-design` system for token values; this file applies them (see `apps/desktop/AGENTS.md`).
- **joins:** [island-shell](island-shell.md) (classes and inline accent), [notch-sizes](notch-sizes.md) (Mica size `880px 560px`, `apps/desktop/src/app.css:320`), `platform/backdrop` (sets `--mica-dark`/`--mica-light` in `apps/desktop/src/lib/island/Island.svelte:313-319`).
- **looks-like-but-is-not:** `tori-design` itself, the source of the design system, which is a separate repo and plugin.

## If you change this

- **Hits:** `app.css` tokens and utilities; `apps/desktop/tests/unit/app.test.ts`; `Island.svelte` `syncAccent` and `syncBackdrop`; every component that uses `glass`, `float`, `row`, `orb`, `toggle`.
- **Does not hit:** the Rust backdrop code, unless the Mica source size changes (see notch-sizes).

## See

- Source: `apps/desktop/src/app.css`
- Rules: `apps/desktop/AGENTS.md`
