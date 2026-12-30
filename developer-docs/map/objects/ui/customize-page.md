---
type: object
cluster: ui
universe: live # live | leftover | ghost
status: verified
description: The Customize page: a live Wisp preview with tint, face sliders and expressions, plus a reset with undo
cites: [apps/desktop/src/lib/pages/Customize.svelte, apps/desktop/src/lib/mascot/face.ts, apps/desktop/src/lib/mascot/rig.ts, apps/desktop/src/lib/settings.ts, apps/desktop/src/lib/settings.svelte.ts, apps/desktop/src/lib/ui/primitives/Slider.svelte]
stamp: bfa0269733c4
---

# Customize page

`pages/Customize.svelte` is the mascot editor opened from Settings → Wisp. It shows the wisp large, lets the user pick tint and shape, and writes `settings.tint`, `settings.face` and `settings.matchAccent` as they change.

## Why this shape

The preview is the same `Wisp` component the island draws, so what the user edits is what they get. Reset is undoable for five seconds rather than confirmed, which matches the reversible-by-default rule.

## Shape

- Props `ondone`, `onpreview`. `apps/desktop/src/lib/pages/Customize.svelte:17-18`.
- Preview: `Group label="Preview"` with a `Wisp` at `lod="full"` in `day` or `dark` from `prefers-color-scheme` `apps/desktop/src/lib/pages/Customize.svelte:58-70`, `:20`.
- Face: sliders bound to `settings.face` through `faceValue`, `faceStep`, `withFace` from `mascot/face.ts` (`apps/desktop/src/lib/pages/Customize.svelte:4`); `Slider` `:113`.
- Reset: `resetMascot` copies `DEFAULTS` tint, matchAccent and face into `settings`, keeps the previous values for undo, and clears the undo after 5000 ms `:27-34`. `performUndo` `:36-40`.
- Back button in the header `:49`; layout from `settings.layout` `:22`.

## Connected to

- **owns:** the mascot editing UI and the reset-with-undo.
- **owned-by:** [settings page](settings-page.md) opens it (`oncustomize`).
- **joins:** [settings store](settings-store.md) (`tint`, `matchAccent`, `face`); the mascot modules `mascot/face.ts` and `mascot/rig.ts` (`TINTS`, `EMOTIONS`, `RANGES`); the Slider primitive (`ui/primitives/Slider.svelte`, imported only by this page; the volume strips use their own `ui/primitives/VolumeSlider.svelte`); [settings card and row](settings-card-and-row.md).
- **looks-like-but-is-not:** the island's Wisp itself (`island/` draws it live); this page only previews.

## If you change this

- **Hits:** `DEFAULTS.tint`, `matchAccent`, `face` in `settings.ts`; `RANGES` in `mascot/rig.ts` (`:21`) if a slider bound changes; `Slider.svelte` props (`value`, `min`, `max`, `step`, `label`, `width`, `onchange`); the mascot cards (`mascot/` cluster) because the preview uses `Wisp`.
- **Does not hit:** Settings' section list; the `settings` persistence.

## See

- Source: `apps/desktop/src/lib/pages/Customize.svelte`, `apps/desktop/src/lib/ui/primitives/Slider.svelte`
- Rules: `apps/desktop/src/lib/mascot/AGENTS.md`; `apps/desktop/AGENTS.md` (Pages and modules)
