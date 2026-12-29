---
type: object
cluster: island
universe: live # live | leftover | ghost
status: verified
description: The --ease-unfold and --ease-fold spring curves and the morph and held-size rules that use them
cites: [apps/desktop/src/app.css, apps/desktop/src/lib/island/Island.svelte, apps/desktop/src/lib/island/Live.svelte, apps/desktop/tests/unit/app.test.ts]
stamp: c83d4f0102bb
---

# Morph springs

The two `linear()` spring easings that make the island grow and fold, the CSS transitions that use them, and the "hold the largest size" rule that keeps the window from shrinking mid-morph.

## Why this shape

The island is a physical object: it grows on one spring and folds on a softer one, so the glass pours open and drains shut. The window cannot shrink until the glass has settled, so the shell remembers the largest size it has shown.

## Shape

- `--ease-unfold` is a `linear(...)` curve starting `0, 0.1392, ...` (`apps/desktop/src/app.css:9-51`); `--ease-fold` starts at `apps/desktop/src/app.css:52`.
- Island CSS: fold transitions for the default case (height 320 ms, width 400 ms, radius 320 ms) and unfold for `.island.open` (width 480 ms, height 580 ms, radius 580 ms) (`apps/desktop/src/lib/island/Island.svelte:990-1004`).
- `settle` (`apps/desktop/src/lib/island/Island.svelte:761-771`) runs on `transitionend`: when the glass is within 2 px of its target it sets `held` to the target and clears the close-unmount timer.
- Held size: `stage` is `max(target, held)` (`apps/desktop/src/lib/island/Island.svelte:517-520`); an `$effect` grows `held` when the target grows (`apps/desktop/src/lib/island/Island.svelte:523-530`). This is the one effect in the shell that is not a subscription; the comment says a derived value cannot remember the peak.
- Reuse: `Live.svelte` arrives on `--ease-unfold` (`apps/desktop/src/lib/island/Live.svelte:45`); the `settle` utility uses it (`apps/desktop/src/app.css:411`).
- Guard: `apps/desktop/tests/unit/app.test.ts:74-86` checks curves run 0 to 1, unfold peaks between 1.015 and 1.04, fold stays under 1.02.

## Connected to

- **owns:** nothing.
- **owned-by:** [island-shell](island-shell.md).
- **joins:** [island-window](island-window.md) (the window keeps the held size), [notch-sizes](notch-sizes.md) (targets).
- **looks-like-but-is-not:** the `--ease-*` tokens used by ordinary UI rows. Only the island has the bounce allowance.

## If you change this

- **Hits:** the two `linear()` curves in `app.css`; the `.island` transitions in `Island.svelte`; `apps/desktop/tests/unit/app.test.ts` bounds; `held` logic in `Island.svelte`.
- **Does not hit:** `notch-sizes` values, the Rust window placement.

## See

- Source: `apps/desktop/src/app.css`
- Rules: `apps/desktop/AGENTS.md`
