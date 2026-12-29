---
type: object
cluster: platform
universe: live # live | leftover | ghost
status: verified
description: accentFor(tint, mode): turns a tint into an accent and ink that pass WCAG 4.5 on the glass
cites: [apps/desktop/src/lib/accent.ts, apps/desktop/src/lib/island/Island.svelte, apps/desktop/tests/unit/lib/accent.test.ts, apps/desktop/src/lib/mascot/rig.ts]
stamp: cb189a3386ad
---

# Accent and contrast

`accent.ts` takes a tint name and a mode (`dark` or `day`) and returns an `accent` colour and an `ink` colour that both clear WCAG AA contrast (4.5:1) against the ground. The island writes them to CSS variables.

## Why this shape

Tints in the mascot palette (`TINTS` in `mascot/rig.ts`) are chosen for the eyes, not for text. Some tints are too close to the ground to read as an accent. Rather than hand-tune every tint, the function walks the colour away from the ground until it passes.

## Shape

- `GROUND` (`apps/desktop/src/lib/accent.ts:3`): `dark` `#1a1a1a`, `day` `#f4f4f4`. `MIN_CONTRAST` = 4.5 (`:4`).
- `luminance` (`:12-18`) and `contrast` (`:20-23`) are the WCAG relative-luminance formula.
- `pickInk` (`:25-28`): uses the preferred ink if it clears 4.5 against the accent; otherwise black or white, whichever contrasts more.
- `accentFor` (`:30-40`):
  - starts from the tint's `glow` (dark) or `irisMid` (day), `:33`
  - walks toward white (dark) or black (day) in 5% steps until contrast against the ground reaches 4.5, `:36-38`
  - ink preference is `pupil` in dark and `#ffffff` in day, `:39`
- Caller: `apps/desktop/src/lib/island/Island.svelte:226` picks `day ? "day" : "dark"` and sets `--accent`, `--accent-ink`, `--accent-soft` (`:227-229`). `--accent-soft` is a 12% or 16% `color-mix` depending on mode.
- Tests: `apps/desktop/tests/unit/lib/accent.test.ts:6-8` (21:1 for black on white) and `:10-18` (every tint in both modes clears 4.5 for accent-on-ground and ink-on-accent).

## Connected to

- **owns:** none
- **owned-by:** none
- **joins:** `mascot/rig.ts` (`TINTS`, keyed by tint name then mode, with `glow`, `irisMid`, `pupil`). The mascot cluster owns that palette.
- **looks-like-but-is-not:** `TINTS` itself. The raw tint is the eye colour; `accentFor` is the readable version used for UI.

## If you change this

- **Hits:** `accent.ts`; `tests/unit/lib/accent.test.ts` (it iterates every tint, so a new tint is tested automatically); `apps/desktop/src/lib/island/Island.svelte:226-229` if you change the variable names; any CSS that reads `--accent`, `--accent-ink`, `--accent-soft`.
- **Does not hit:** `TINTS` values. Changing a tint changes the input, not the rule; the test still guards it.

## See

- Source: `apps/desktop/src/lib/accent.ts`
- Rules: `apps/desktop/AGENTS.md` (tokens live in `src/app.css`)
