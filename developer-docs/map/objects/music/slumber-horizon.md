---
type: object
cluster: music
universe: live
status: verified
description: SlumberHorizon: static lunar horizon SVG for the Music empty state and the Sound bar ribbon
cites: [apps/desktop/src/lib/ui/SlumberHorizon.svelte, apps/desktop/src/lib/pages/Music.svelte, apps/desktop/src/lib/ui/SoundBar.svelte, apps/desktop/src/app.css]
stamp: 96fd7084bb74
---

# SlumberHorizon

The static horizon drawing behind the Music page's empty state and the Sound bar's idle ribbon. Product word: "horizon"; code: `SlumberHorizon` with `variant` `"sanctuary"` or `"ribbon"`.

## Why this shape

It is decoration only: no store, no state, no events. It takes its colours from the CSS variables `--accent` and `--lunar` and follows the light scheme through `MediaQuery`, so one drawing works in light and dark mode without a second asset.

## Shape

- Props: `variant` (default `"sanctuary"`) `apps/desktop/src/lib/ui/SlumberHorizon.svelte:4-7`.
- Light or dark: `isDay` from `(prefers-color-scheme: light)` `:10`, `:12`, which picks the opacities in each spec (`:21-23`, `:37-39`).
- Two geometry specs chosen by `ribbon`: the ribbon `204x26` `:14-31`, the sanctuary `632x68` `:32-47`. Each is an area fill plus top, bottom and middle strokes.
- Gradients keyed by the component's `uid` (`$props.id()`, `:10`): `sl-g-`, `sl-a-`, `sl-f-` `:53-68`. Glints are circles at fixed points, ribbon `:88-92`, sanctuary `:93-100`.
- Styles: `.slumber-ribbon` 204x26 `:104-109` and `.slumber-svg` absolutely centred on its parent at 632x68 `:111-121`, with `pointer-events: none`. The `<svg>` is `aria-hidden` (`:51`).
- Uses: the Music page empty state `apps/desktop/src/lib/pages/Music.svelte:1063` (sanctuary); the Sound bar `apps/desktop/src/lib/ui/SoundBar.svelte:73` (ribbon, `variant="ribbon"`).

## Connected to

- **owns:** none
- **owned-by:** none (drawn inside [music-page](music-page.md) and `SoundBar.svelte`, which are the consumers)
- **joins:** none at runtime. It reads only the `--accent` and `--lunar` CSS variables defined in `apps/desktop/src/app.css`.
- **looks-like-but-is-not:** [silk-wave](silk-wave.md). Both draw SVG, but silk wave is driven by track data and SlumberHorizon never reads the waveform.

## If you change this

- **Hits:** the two geometry specs and the `variant` prop; the sanctuary call at `apps/desktop/src/lib/pages/Music.svelte:1063` and the ribbon call at `apps/desktop/src/lib/ui/SoundBar.svelte:73`; the `.slumber-ribbon` and `.slumber-svg` sizes, which must still fit their parents.
- **Does not hit:** the media store, the Spotify store, the waveform envelope, and the silk wave geometry. None of them read the horizon.

## See

- Source: `apps/desktop/src/lib/ui/SlumberHorizon.svelte`
- Rules: `apps/desktop/AGENTS.md`
