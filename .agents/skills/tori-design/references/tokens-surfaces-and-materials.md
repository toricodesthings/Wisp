# Tokens, Surface Ladder, Refractive Glass, Spacing & Geometry

All visual styling in Tori Design flows from a single global CSS source of truth (see [`../resources/backbone.css`](../resources/backbone.css)). Components **never** hardcode one-off hex literals, raw RGB/HSL/OKLCH values, framework default color utilities (`slate-*`, `gray-*`, `zinc-*`, `blue-*`, `violet-*`), or `bg-white/*` / `bg-black/*` classes.

---

## 1. Color Temperature, `oklab` Mixing & Three Host Modes

Tori Design bans dead, untinted greys (`#121212`, `#161616`, `#808080`, `#ffffff`) and oversaturated colored backgrounds alike. Every neutral carries a subtle, low-saturation environmental temperature mixed in **`oklab`** (`color-mix(in oklab, ...)`) so translucent steps never turn muddy:

### A. Twilight Mode (Dark Default)
Deep midnight-indigo undertones paired with starlight ink and warm lantern or moonlit accents:

| Token | Role | Reference Value |
| --- | --- | --- |
| `--ground-void` | Deepest backdrop, recessed code wells, dark ink on warm lit fills | `#070e1a` |
| `--ground-deep` | Primary application canvas | `#0a1628` |
| `--ground-base` | Structural panels, sidebars, drawers | `#0f1d32` |
| `--ground-surface` | Cards, inputs, secondary controls | `#152540` |
| `--ground-surface-muted` | Subtle recessed tracks & wells | `#0d1a2e` |
| `--ground-surface-hover` | Hovered surface step | `#1a2d4a` |
| `--ground-elevated` | Floating menus, popovers, dialogs | `#1c2f50` |
| `--ink-primary` | Primary readable text (cool starlight white, never harsh `#fff`) | `#e8edf5` |
| `--ink-soft` | Secondary copy, inactive navigation & control icons | `#b8c5d4` |
| `--ink-muted` | Captions, timestamps, axis labels, micro headers (`≥ 0.9` opacity!) | `#8899b0` |
| `--border-subtle` / `--border-light` | Crisp overhead/perimeter hairlines | `color-mix(in oklab, white 8%–18%, transparent)` |

### B. Daylight Mode (`[data-theme="daylight"]` or `prefers-color-scheme: light`)
Warm sunlit alabaster and parchment — never clinical hospital white:

| Token | Role | Reference Value |
| --- | --- | --- |
| `--ground-void` | Brightest warm alabaster | `#f8f6f3` |
| `--ground-deep` | Primary daylight canvas | `#f3f0ec` |
| `--ground-base` | Structural panels & sidebars | `#ece8e2` |
| `--ground-surface` | Cards & controls | `#e4dfd8` |
| `--ground-elevated` | Elevated floating surfaces | `#d8d1c8` |
| `--ink-primary` | Deep slate ink | `#1e293b` |
| `--ink-soft` | Secondary copy & icons | `#475569` |
| `--ink-muted` | Tertiary metadata (`≥ 4.5:1` contrast on its surface) | `#64748b` |
| `--border-subtle` / `--border-light` | Warm umber hairlines | `rgb(60 40 10 / 0.08–0.14)` |

**Daylight Optical Adaptation Rules:**
1. **Warm umber shadows, never black:** Tint daylight shadows warm (`0 6px 18px rgb(60 40 10 / 0.08)` on cards, `0 28px 70px -26px rgb(94 72 41 / 0.35–0.45)` on floating glass/docks) so warm paper never looks soiled.
2. **Pigment darkening for WCAG AA (`≥ 4.5:1`):** Luminous pastels that sing on dark (`#ffc98a` / `#e8a44a` lantern, `#7eb8d4` moonlit) wash out on parchment. Remap daylight accents to rich earth/jewel pigments (`#964200` burnt amber, `#00637d` deep ocean, `#a53300` terracotta, `#00692e` forest) with light `--accent-ink` (`#fffaf3` / `#ffffff`).

### C. Adaptive Translucent / Desktop Overlay Mode (Islands, HUDs & Mica Shells)
Not every Tori application owns a full-bleed opaque page background. Desktop companions, floating islands, menubar popovers, and translucent widgets sit directly over OS Mica, Acrylic, or arbitrary user wallpapers (`html, body { background: transparent; }`):
- **Hue-neutral clear glass:** The shell owns no fixed blue slab; `--glass-fill` (`color-mix(in oklab, #070e1a 80%, transparent)` dark / `color-mix(in oklab, #f8f6f3 78%, transparent)` light) paired with an inner radial `--glass-glow` (`color-mix(in oklab, #fbeedd 10%, transparent)`) adopts the warmth of what is live (album cover wash, solar hour, weather sky, or companion light) while keeping text contrast rock-solid over any wallpaper.
- **World-tinted ground ramps for standalone brands:** While Twilight indigo is Tori's default workspace world, landing pages or domain-specific apps may shift the ultra-low-saturation undertone toward their 5-line Direction **World** (e.g., warm umber-slate `#12110f`–`#262421` for literary/craft worlds) — **provided** surfaces remain unmistakably neutral (never reading as orange, brown, purple, or green slabs) and preserve Tori's `oklab` glass and ink contrast.

### D. Semantic Accent Discipline & Restraint
- Components reference **only** semantic tokens (`--accent-primary`, `--accent-ink` / `--primary-foreground`, `--accent-primary-soft`, `--accent-secondary`) — never raw pigment variables — enabling `[data-palette]` or dynamic media/seasonal shifts with zero component edits.
- **Scarcity gives the accent power:** In application chrome, `--accent-primary` covers only a few percent of the viewport (the single primary `.accent-fill` CTA, active toggle/selection state, or a live running figure). Semantic status colors (`--feedback-success`, `--feedback-error`) appear **only** when communicating real state or deltas, toned in `oklab` to sit inside the world.

---

## 2. Ambient Light & Architectural Washes (Never Slop Blobs)

- **Full-Viewport Sanctuary Ground (`.bg-sanctuary`):** Layer 2–3 ultra-low-opacity (`3%–6%`) asymmetric radial washes (`8% 0%` secondary cool light, `92% 8%` primary warm light, `50% 100%` horizon glow) over a `175deg` `--ground-deep` → `--ground-void` base.
- **Directional Alcove & Stage Washes:** Inside focal cards, stages, or active instruments (like a running timer or live weather alcove), cast a single restrained directional radial wash (`88% 95% at 22% 50%` or `78% 50%`, `10%–12%` `oklab` mix fading to `transparent` by `73%`) anchored behind the dial/medallion side — never a centered neon blob behind body copy.
- **Restrained Celestial Micro-Details:** Reserve 4-point star crests, `7px` rotated diamond gems, or hover-only micro-embers strictly for editorial mastheads or focal crests — never inside dense navigation, tables, or working lists.

---

## 3. The 8-Step Surface Elevation Ladder

Every container sits on **one** explicit rung from ground to floating overlay:

| Rung | Class / Role | Optical Composition |
| --- | --- | --- |
| 0 | `ground` (`.bg-sanctuary` / OS wallpaper) | Root environmental canvas. |
| 1 | `.surface-composer` | Focal input/command well (`62%` raised mix, subtle corner radial light, `1px` specular top inset, `4px` `10%` accent halo on `:focus-within`). |
| 2 | `.surface-shell` / `.glass` | Persistent structural chrome, islands, floating docks (`38%–80%` `oklab` ground mix + `backdrop-filter` or inner rim catchlights). |
| 3 | `.surface-card` / `.alcove` | Grouped containers & instrument alcoves (`4.2%–22%` mix, `1px` perimeter hairline with brighter `11%–18%` top specular catchlight, soft ambient shadow). |
| 4 | `.surface-item` / `.orb` | Nested tiles, `<kbd>` keycaps, icon medallions (`7%–40%` raised/ink mix). |
| 5 | `.surface-row` | Interactive list/table/lap rows (`8%` mix → `16%` on hover, stateful `--row-wash` overlay — never hardcode `background-color` per state). |
| 6 | `.surface-control` | Neutral buttons, chips, segmented tracks (`item` / `35%` mix + `inset 0 1px 0` `8%` white catchlight + `6%–8%` ink hover lift). |
| 7 | `.surface-dialog` / `.surface-floating` | Modals, popovers, menus, tooltips, toasts (`74%–94%` raised mix, `blur(22px–28px) saturate(1.4–1.8)`, `inset 0 1px 0` catchlight, deep ambient shadow). |

**Wallpaper / Photo Contrast Boost (`[data-bg-image="on"]`):** Globally step up `--card-tint`, `--item-tint`, `--row-tint`, `--control-tint`, and `--floating-tint` on `:root[data-bg-image="on"]` so every rung stays effortlessly legible without per-component overrides.

---

## 4. Refractive Glass & Lit-Material Physics

### A. Overhead Specular Catchlights (Depth Without Neon Glows)
Light falls gently from above:
- Dark cards, alcoves, and controls carry `inset 0 1px 0 color-mix(in oklab, white 8%–18%, transparent)` paired with a `1px` `3.2%–10%` perimeter hairline (or `inset 0 -1px 0` bottom rim on suspended glass islands).
- Daylight surfaces invert or soften the rim (`inset 0 1px 0 color-mix(in oklab, white 70%–90%, transparent)` + `1px` `rgb(60 40 10 / 0.08–0.12)` edge) so panels sit crisply against warm alabaster.
- **No gradients across hues on surfaces:** Surface gradients are restricted to subtle single-tone `oklab` luminance shifts or whisper-level (`≤ 12%`) directional washes.

### B. Subpixel XOR-Masked Refractive Perimeter (`.glass-edge`)
Standard `border-image` breaks `border-radius`. Render diagonal refractive rims (`160deg`: `38%` white top-left → `6%` mid → `transparent` → `14%` bottom-right) on `::before` (`inset: 0; padding: 1px; border-radius: inherit; pointer-events: none`) masked with `-webkit-mask-composite: xor; mask-composite: exclude`.

### C. Lit Interactive Fills (`.accent-fill` / `.lit`) vs. Flat Passive Metadata
- **Primary interactive controls** (primary CTA, play/start button, active toggle thumb track, confirm checkmark) wear `.accent-fill` / `.lit`: a `180deg` `oklab` gradient (`14%–16%` white-lifted top → pure `--accent-primary` at `58%` → `6%` black-shaded base), `inset 0 1px 0 rgb(255 255 255 / 0.28–0.40)` top specular highlight, `inset 0 -1px 0 rgb(0 0 0 / 0.12)` bottom lip, and `0 6px 18px -6px` tone-tinted shadow (`filter: brightness(1.07)` or `--fill-lift: 20%` on `:hover`).
- **Passive elements** (counts, category dots, status tags, keyboard `<kbd>` caps) stay **flat** on `.surface-item` with zero drop shadow or bevel so passive metadata never impersonates a button.

### D. Backdrop-Filter Discipline
Always pair `-webkit-backdrop-filter` before `backdrop-filter`, and **never nest a blurred translucent child inside an already-blurred parent** (use tint-only `.surface-item` / `.surface-control` inside blurred islands, sheets, and popovers).

---

## 5. The `4px` Spatial Grid, Gestalt Grouping & Columnar Alignment

Spacing is the first pass of every layout and audit because typography, color, and density read completely differently once rhythm and alignment lock into place:

1. **The `4px` Scale:** Margins, paddings, gaps, and fixed heights snap to multiples of `4px` (`4, 8, 12, 16, 20, 24, 32, 40, 48, 64, 80, 96, 128` — intermediate multiples like `28px` or `104px` are valid). `2px` micro-steps are allowed **only** inside compact controls/chips or to optically center an element. Delete arbitrary one-offs (`mt-[13px]`, `py-[11px]`, `ml-[7px]`).
2. **Equal Role = Equal Size:** Every sibling row in a list shares one height and one gap; every sibling card or alcove in a row shares one height and padding.
3. **Gestalt Proximity:** Space *inside* a group must be visibly smaller than space *between* groups (`2px–8px` between sibling rows; `12px–24px` between card groups; `32px–64px` between app sections; `80px–128px` between editorial landing chapters). A sidebar group label sits closer to its own items (`24px` above, `6px–8px` below) than to the group preceding it.
4. **Density-Matched Padding:** Compact sidebars, islands, and alcoves `12px–16px`; standard cards `20px–24px`; desktop page gutters `24px–32px`. Navigation is the densest chrome (`32px–36px` fine-pointer row height, `44px` coarse-touch floor, `2px–4px` gap).
5. **Strict Columnar Axes:** Leading icons sit in a fixed-width box (`16px–20px`) with a fixed label gap (`8px–12px`) so all labels start on one vertical line; trailing numbers (`tabular-nums`) align right (`inline-end`) in one clean column. Never nudge individual items off-grid with ad-hoc `translate` or margins.

---

## 6. Superellipse Squircles & Concentric Corner Radii

Apply progressive `corner-shape: superellipse(1.3)` inside `@supports (corner-shape: squircle)` on all rounded rectangular surfaces (`corner-shape: inherit` on `::before`/`::after`), while keeping `9999px` capsules, orbs, and circular dials `corner-shape: round`.

**Concentric nested radii are mandatory**, in every app, on every nested element (card → row, menu → item, track → glider, island → tile):
$$R_{\text{inner}} = \max\big(R_{\text{outer}} - (\text{padding} + \text{border}),\ R_{\text{outer}} / 2\big)$$

1. **Inner = Outer − padding.** The child's corner shares the parent's centre of curvature.
2. **Count the border.** A `1px` rim is part of the gap: `24px` outer, `8px` padding, `1px` border → `15px` inner.
3. **Subtraction only holds for small padding.** As the edges move apart the corners stop reading as concentric; past that point ease back to the child's own radius, and never go below half the card's radius (`24px` card, `16px` padding → `12px`, not `8px`).

| Tier | Radius | Canonical Targets |
| --- | --- | --- |
| **Island / Sheet / Dialog** | `24px` – `32px` | Desktop dialogs (`28px`), bottom sheets (`rounded-t-[28px]`), focal composers, morphing island shells. |
| **Alcove / Feature Card** | `20px` – `26px` | Instrument alcoves (`22px`), rich standalone cards (`24px–26px`; steps to `18px` in compact density). |
| **Panel / Container / Tile** | `14px` – `18px` | Popovers, toasts (`16px–20px`), forecast day tiles (`18px`), grouped rows (`14px`), segmented outer tracks. |
| **Control / Menu** | `10px` – `12px` | Inputs, standard rectangular controls, floating menus (`12px` outer with `4px` padding → `8px` inner menu item). |
| **Keycap / Micro Tag** | `6px` – `8px` | `<kbd>` shortcut keycaps (`7px`), compact inner cells, inline code tags (never `< 4px`). |
| **Capsule / Orb** | `9999px` | Tactile pill buttons, floating docks, circular icon orbs/medallions, toggles, segmented active gliders. |

---

## 7. Universal Semantic Z-Index Scale (`.layer-*`)

Arbitrary `z-index` values (`z-20`, `z-50`, `z-[9999]`) are banned in components (`-1` to `10` permitted strictly for local stacking inside an `isolation: isolate` component). All shell and overlay elevation uses named tokens:

| Token | Value | Utility | Role |
| --- | --- | --- | --- |
| `--z-shell-base` | `10` | `.layer-shell-base` | Sidebars, structural rails |
| `--z-shell-header` | `20` | `.layer-shell-header` | Sticky page headers, bottom docks, inline menus |
| `--z-floating-bar` | `30` | `.layer-floating-bar` | Contextual batch bars, floating action orbs |
| `--z-route-backdrop` | `60` | `.layer-route-backdrop` | Scrim behind side panels or primary sheets |
| `--z-route-overlay` | `70` | `.layer-route-overlay` | Primary detail panels & peek/bottom sheets |
| `--z-utility-surface` | `80` | `.layer-utility-surface` | Command palettes, secondary utility overlays |
| `--z-fullscreen-surface` | `90` | `.layer-fullscreen-surface` | Lightboxes, fullscreen media/focus views |
| `--z-stacked-backdrop` | `95` | `.layer-stacked-backdrop` | Scrim for secondary sheets stacked above an overlay |
| `--z-stacked-sheet` | `100` | `.layer-stacked-sheet` | Nested secondary sheets, connection banners |
| `--z-system-dialog` | `110` | `.layer-system-dialog` | Modal `Dialog` and `AlertDialog` |
| `--z-floating-ui` | `120` | `.layer-floating-ui` | `Popover`, `DropdownMenu`, `Select`, `Tooltip`, `Toast` (always above modals) |
| `--z-loading-screen` | `200` | `.layer-loading-screen` | Cold-boot splash layer only |
