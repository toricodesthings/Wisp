# Tokens, Surface Ladder, Refractive Glass & Geometry

All visual styling in Tori Design flows from a single global CSS source of truth (see [`../resources/backbone.css`](../resources/backbone.css)). Components **never** hardcode hex values, raw RGB/HSL alphas, framework default color scales (`slate-*`, `gray-*`, `zinc-*`, `blue-*`), or `bg-white/*` / `bg-black/*` utilities.

---

## 1. Color Temperature & Dual-Mode Architecture

Tori Design avoids dead neutral greys (`#121212`, `#808080`, `#ffffff`). Every neutral carries cohesive environmental temperature:

### Dark Mode ("Twilight" — Default)
Built on deep midnight navy-indigo undertones paired with starlight silver-white ink and warm amber/coral or cool moonlit accents:

| Token | Role | Reference Value |
| --- | --- | --- |
| `--ground-void` | Deepest backdrop, recessed code blocks, primary-button dark ink | `#070e1a` |
| `--ground-deep` | Main app canvas background | `#0a1628` |
| `--ground-base` | Raised structural panels, drawers, sidebars | `#0f1d32` |
| `--ground-surface` | Interactive cards, inputs, secondary buttons | `#152540` |
| `--ground-surface-muted` | Subtle recessed wells | `#0d1a2e` |
| `--ground-surface-hover` | Hovered surface fill | `#1a2d4a` |
| `--ground-elevated` | Popovers, floating banners, table headers | `#1c2f50` |
| `--ink-primary` | Primary readable text (cool starlight white, never harsh `#fff`) | `#e8edf5` |
| `--ink-soft` | Secondary descriptions, inactive nav labels | `#b8c5d4` |
| `--ink-muted` | Timestamps, placeholders, micro-caps headers (keep opacity `≥ 0.9`!) | `#8899b0` |
| `--border-subtle` | Hairline structural dividers | `rgba(255, 255, 255, 0.10)` |
| `--border-light` | Card/dialog/input borders | `rgba(255, 255, 255, 0.15)` |
| `--border-interactive` | Hovered/active control borders | `rgba(255, 255, 255, 0.20)` |

### Light Mode (`[data-theme="daylight"]`)
Daylight mode is **warm sunlit parchment and stone**, never clinical hospital white:

| Token | Role | Reference Value |
| --- | --- | --- |
| `--ground-void` | Brightest warm alabaster | `#f8f6f3` |
| `--ground-deep` | Main daylight canvas | `#f3f0ec` |
| `--ground-base` | Structural panels & sidebars | `#ece8e2` |
| `--ground-surface` | Cards & controls | `#e4dfd8` |
| `--ground-elevated` | Elevated surfaces | `#d8d1c8` |
| `--ink-primary` | Deep warm-cool slate ink | `#1e293b` |
| `--ink-soft` | Secondary copy | `#475569` |
| `--ink-muted` | Tertiary metadata | `#64748b` |
| `--border-light` / `--border-subtle` | Crisp ink hairlines | `rgba(0, 0, 0, 0.08)` / `rgba(0, 0, 0, 0.10)` |

**Critical Daylight Adaptation Rules:**
1. **Warm umber shadows, not black:** In daylight, drop shadows tint warm (`rgba(60, 40, 10, 0.08)` on cards, `rgba(94, 72, 41, 0.28)` on floating docks) so paper surfaces never look dirty.
2. **Darken luminous accents for WCAG AA:** Pastels/ambers that glow on dark (`#e8a44a` lantern, `#7eb8d4` moonlit) wash out on parchment. Remap `--accent-primary` in `[data-theme="daylight"]` to rich earth/jewel pigments (`#964200` burnt amber, `#00637d` deep ocean, `#a53300` terracotta, `#00692e` forest) and flip `--primary-foreground` from `#070e1a` to `#ffffff`.

### Semantic Accent Indirection & Multi-Axis Modes
Components reference **only** semantic accent variables (`--accent-primary`, `--accent-primary-soft`, `--accent-primary-dim`, `--accent-secondary`, `--accent-glow`, `--primary-foreground`) — **never** the underlying palette primitive (`--color-lantern`). This allows `[data-palette="ember|rose|violet|sapphire|jade|copper|frost"]` and `[data-accent="soft|vivid"]` on `<html>` to re-tint the entire application with zero component overrides.

### Ambient Multi-Radial Ground (`.bg-sanctuary`) & Inspirational World-Building
Never leave the app root a flat hex fill. Layer 3–4 ultra-low-opacity (`3%–6%`) radial light sources at asymmetric edges (`8% 0%` cool moonlit secondary, `92% 8%` warm lantern primary, `50% 100%` horizon warmth) over a `175deg` `--ground-deep` → `--ground-void` linear gradient so the workspace feels like a painterly twilight sky rather than a dark-mode spreadsheet.

**Cinematic Atmospheric Craft (Prestige Fantasy Without Cheapness):**
- **Seasonal & Emotional Presets (`[data-theme-preset]` / `[data-season]`):** Shift the subtle ambient surface tint (`2%–3%`) and accent hue across evocative seasonal moods (`spring-bloom` rose `#e879a8`, `summer-coast` sapphire `#60a5fa`, `autumn-hearth` copper `#d9956a`, `winter-frost` ice `#7eb8d4`, `midnight-garden` violet `#a78bfa`, `golden-hour` ember `#e87461`) so the world feels alive and personal.
- **Directional Aurora & Dialog Glows (`.aurora-accent`, `.dialog-glow`):** Layer ultra-soft (`3%–9%`) radial corner washes on `::before` (`z-index: -1`, `isolation: isolate`) inside hero surfaces, settings headers, and featured modals so light appears to emanate gently from the architecture itself.
- **Restrained Celestial Micro-Ornaments (Editorial & Feature Moments):** On hero CTAs, mastheads, and summary cards, elevate craft with tiny, crisp details — a centered 4-point star crest (`M0,-8 Q0,0 8,0 Q0,0 0,8 Q0,0 -8,0 Q0,0 0,-8 Z`), `7px` `rotate: 45deg` lit diamond corner gems, or hover-only micro-twinkles/embers (`animation-play-state: paused` until `:hover`, hidden under `prefers-reduced-motion`). Keep these micro-scale and razor-sharp — never oversized, cartoonish, or distracting inside dense working lists.

---

## 2. The 8-Step Surface Elevation Ladder

Every container belongs to **one** rung on the elevation ladder, ordered from lowest (closest to the ground) to highest (closest to the user):

| Rung | Utility Class | Composition & Visual Role |
| --- | --- | --- |
| 0 | `ground` (`.bg-sanctuary`) | Root canvas gradient or user photo backdrop. |
| 1 | `.surface-composer` | Hero creation/input surface (`62%` raised panel mix, dual radial corner glow, `1px` XOR gradient rim that brightens to `opacity: 1` + `4px` soft aura on `:focus-within`). |
| 2 | `.surface-shell` | Persistent structural chrome: page headers, sidebars, right detail rails (`38%` panel mix + `blur(10px) saturate(115%)`; drops blur over photo backgrounds for GPU speed). |
| 3 | `.surface-card` | Primary grouped containers & columns (`22%` panel mix → `32%` on `[data-lift]:hover` or `[data-state="selected"]`, `1px` border with **brighter top specular edge** `18%` vs `10%` sides, soft `0 8px 24px rgba(0,0,0,0.12)` shadow). |
| 4 | `.surface-item` / `.surface-chip` | Nested items, pills, and calendar blocks inside a card (`40%` raised panel mix + optional `--chip-wash` tint). |
| 5 | `.surface-row` | List rows & interactive items (`8%` panel mix → `16%` on `:hover`, plus `--row-wash` via `linear-gradient(var(--row-wash), var(--row-wash))`). **Rule:** Row states (selected, priority, warning) set `--row-tint` or `--row-wash` — **never** override `background-color` directly! |
| 6 | `.surface-control` | Buttons, select triggers, header tiles (`35%` raised panel mix → `50%` + `inset 0 0 0 999px` `6%` ink wash on `:hover`). `.surface-control-accent` mixes `15%` → `25%` `--accent-primary`. |
| 7 | `.surface-dialog` / `.surface-floating` | Modals (`80%` raised mix, `blur(28px) saturate(1.4)`, deep `0 32px 72px` shadow + `1px` top inset highlight) and menus/popovers/tooltips (`74%` raised mix, `blur(22px) saturate(1.8) brightness(0.92)` in dark / `1.04` in daylight). |

### Photo / Custom Backdrop Resilience (`[data-bg-image="on"]`)
When a user enables a custom wallpaper or translucent window backdrop, standard `8%–35%` tints lose legibility. Globally step up the tint variables on `:root[data-bg-image="on"]` (`--card-tint: 50%`, `--item-tint: 72%`, `--row-tint: 28%`, `--control-tint: 54%`, `--floating-tint: 85%`) — every surface on the ladder automatically becomes legible without touching a single component!

---

## 3. Refractive Glass & Lit-Material Physics

Tori Design simulates physical optics through three signature techniques:

### A. Overhead Specular Rim Light
Light falls from above. Floating cards, toasts, and dialogs carry a subtle top-edge catchlight:
- On `.surface-card` (dark mode): `border: 1px solid color-mix(in srgb, white 10%, transparent); border-top-color: color-mix(in srgb, white 18%, transparent);`
- In daylight mode, invert the weight so the card sits *into* the warm paper: `border-top-color: rgba(0, 0, 0, 0.05); border-bottom-color: rgba(0, 0, 0, 0.14);`
- On dialogs, toasts, and docks: `box-shadow: ..., inset 0 1px 0 rgba(255, 255, 255, 0.06);` (`0.55–0.7` in daylight).

### B. Subpixel XOR-Masked Gradient Borders (`.glass-edge`)
Standard CSS `border-image` breaks `border-radius`. For floating docks, menus, and hero panels, render a refractive diagonal rim (`160deg`: `38%` white top-left → `6%` mid → `transparent` → `14%` bottom-right) on a `::before` pseudo-element with `padding: 1px; border-radius: inherit;` masked to the `1px` perimeter:
```css
-webkit-mask: linear-gradient(#000 0 0) content-box, linear-gradient(#000 0 0);
-webkit-mask-composite: xor;
mask-composite: exclude;
```

### C. Lit Interactive Fills (`.accent-fill`) vs Flat Indicators
- **Interactive primary actions** (primary buttons, submit checkmarks, floating creation orbs, send buttons) use `.accent-fill`: an `oklab` vertical gradient (`14%` white-lifted top → pure `--fill-tone` at `58%` → `6%` black-shaded bottom; `--fill-lift` rises to `20%` on hover), `1px` `20%`-white-mixed border, `inset 0 1px 0 rgb(255 255 255 / 0.28)` top highlight, `inset 0 -1px 0 rgb(0 0 0 / 0.12)` bottom lip, and `0 6px 18px -6px` tone-tinted ambient shadow.
- **Non-interactive indicators** (status dots, count badges, category tags, priority bars) stay **flat** (no bevel gradient or button drop shadow) so users never mistake passive metadata for a pressable button.

### D. Backdrop-Filter Discipline
- Always write `-webkit-backdrop-filter` immediately before standard `backdrop-filter`.
- **Never stack a light translucent surface directly inside another blurred translucent surface** — contrast collapses and GPU overdraw spikes. Inside a blurred sheet or popover, use tint-only `.surface-item` / `.surface-control` layers without nested `backdrop-filter`.

---

## 4. Superellipse Squircles & Concentric Corner Radii

### Progressive Superellipse Squircles
Standard circular CSS `border-radius` creates an abrupt curvature discontinuity where the straight edge meets the arc. Tori Design sets `--corner-shape: superellipse(1.3)` inside `@supports (corner-shape: squircle)` for all rounded boxes, giving cards, buttons, and dialogs Apple's continuous-curvature hardware feel:
- **Exclude pills & circles:** Elements with `rounded-full` / `border-radius: 9999px` stay true circles/capsules (`corner-shape: round`).
- **Inherit on pseudo-elements:** Set `corner-shape: inherit` on `::before`, `::after`, and `rounded-[inherit]` children so XOR glass rims match the parent squircle identically.

### Canonical Corner Radius Ladder & Concentric Math
Never pick random radii. Use the tiered scale and maintain **concentric nesting** ($R_{\text{inner}} = \max(0, R_{\text{outer}} - \text{inset padding})$):

| Tier | Radius | Where Used |
| --- | --- | --- |
| **Sheet / Dialog** | `28px` (`1.75rem`) – `32px` (`2rem`) | Desktop dialogs (`28px`), mobile bottom sheets (`rounded-t-[28px]` / `2rem`), hero `.surface-composer` (`28px`), kanban board columns (`28px`). |
| **Standalone Row / Card** | `26px` | Rich standalone list cards / task rows (`rounded-[26px]`). (Tightens to `18px` / `1.125rem` in `[data-density="compact"]`.) |
| **Container / Tile** | `16px` (`1rem` / `rounded-2xl`) | Popovers, toasts (`20px` desktop / `16px` mobile), header action tiles, large buttons (`lg`), segmented control outer track. |
| **Control / Menu** | `12px` (`0.75rem` / `rounded-xl`) | Standard buttons (`md`), text inputs, dropdown/context menus (`p-1` / `4px` padding), desktop icon buttons. |
| **Inner Item** | `8px` (`0.5rem` / `rounded-lg`) | Menu rows inside a `12px` menu (`12px - 4px = 8px`), small buttons (`sm`), tooltips, inline code/badges. |
| **Capsule / Orb** | `9999px` (`rounded-full`) | Mobile bottom dock, floating action orb, toast action pills, metadata chips, checkboxes, and `< 768px` phone header icon buttons. |

---

## 5. Semantic Z-Index Layer Scale (`.layer-*`)

Arbitrary `z-index` wars (`z-20`, `z-50`, `z-[9999]`) are **strictly banned** in components (only `z-0` and `z-10` are permitted for local stacking inside an `isolation: isolate` component). All viewport/overlay stacking uses named `.layer-*` utilities:

| Token | Value | Utility | Purpose |
| --- | --- | --- | --- |
| `--z-shell-base` | `10` | `.layer-shell-base` | Sidebars, structural rails |
| `--z-shell-header` | `20` | `.layer-shell-header` | Sticky page headers, mobile bottom dock |
| `--z-floating-bar` | `30` | `.layer-floating-bar` | Contextual batch bars, floating creation orb, period dock |
| `--z-route-backdrop` | `60` | `.layer-route-backdrop` | Scrim behind route-level side panels / peek sheets |
| `--z-route-overlay` | `70` | `.layer-route-overlay` | Route-level `ResponsiveOverlayPanel` / detail sheets |
| `--z-utility-surface` | `80` | `.layer-utility-surface` | Command palettes, secondary utility overlays |
| `--z-fullscreen-surface` | `90` | `.layer-fullscreen-surface` | Lightboxes (`ImageViewer`), full-screen focus modes |
| `--z-room-sheet-backdrop` | `95` | `.layer-room-sheet-backdrop` | Scrim for secondary sheets stacked over a route overlay |
| `--z-room-sheet` | `100` | `.layer-room-sheet` | Stacked room/share/settings sheets, offline banner |
| `--z-system-dialog` | `110` | `.layer-system-dialog` | Modal `Dialog` and `AlertDialog` |
| `--z-floating-ui` | `120` | `.layer-floating-ui` | `Popover`, `DropdownMenu`, `Select`, `Tooltip`, `Toast` (always above dialogs!) |
| `--z-loading-screen` | `200` | `.layer-loading-screen` | Initial cold-boot splash host only |
