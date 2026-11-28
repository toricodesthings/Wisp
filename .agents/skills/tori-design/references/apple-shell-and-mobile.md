# Adaptive Shells, Ambient Islands, Mobile Chrome & Sheet Physics

Tori Design adapts spatial architecture to **host form factor × viewport geometry × pointer modality**. Full-viewport web/desktop workspaces recompose cleanly between macOS-grade desktop precision and iOS-grade thumb ergonomics, while compact desktop companions and overlays follow a calm, non-intrusive attention ladder.

---

## 1. Full-Viewport Shell Matrix (`ShellMode`)

Raw width breakpoints (`sm:`, `md:`, `lg:`) cannot distinguish a `900px` mouse-driven desktop window from a `900px` touch tablet. Classify shells using **both** `width` and `isTouch` (`matchMedia("(hover: none) and (pointer: coarse)").matches`):

```ts
export type ShellMode = "wide" | "laptop" | "tablet" | "phone";

export function getShellMode(width: number, isTouch: boolean): ShellMode {
  if (width >= 1440) return "wide";
  if (width >= 1120 || (!isTouch && width >= 768)) return "laptop";
  if (width >= 768) return "tablet";
  return "phone";
}
// isDesktop = mode === "wide" || mode === "laptop"
// isCompact = mode === "tablet" || mode === "phone"
```

- **Mouse users keep desktop precision down to `768px`** (`laptop` mode preserves hover tooltips, popovers, dense `32px–36px` navigation rows, and context menus in split-screen desktop windows).
- **Real Desktop Proportions:** Full-viewport apps fill the viewport cleanly (`240px–280px` left sidebar + fluid canvas capped at `1440px–1600px`, `24px–32px` page gutters). **Never** shrink a desktop app into a cramped narrow centered column; if rendered inside a marketing preview frame, keep window chrome explicit and preserve real desktop proportions inside.
- **State Continuity Across Resizes:** Branch shell chrome on `ShellMode` (`data-shell` on `<html>`), never scattering structural `sm:`/`md:` hides that unmount active inputs or lose scroll position.

### Desktop vs. Compact Touch Recomposition

| Architectural Slot | Desktop (`wide` / `laptop`) | Compact Touch (`tablet` / `phone`) |
| --- | --- | --- |
| **Primary Navigation** | Left `Sidebar` (`240px–280px`, dense `32px–36px` rows with `2px–4px` gap, section headers `24px` above / `8px` below; collapsible to an icon rail on `laptop`). | Floating `.glass .glass-edge` capsule **Bottom Dock** (`FloatingDock`) above the home indicator + hub route for secondary destinations. |
| **View Header** | `56px–72px` (`3.5rem–4.5rem`) bar, `20px` `Outfit` title + `·` inline metadata left, compact controls right. | `safe-header-top`, `min-h-[52px]`, `< Back` or micro context eyebrow above **`22px` `Outfit` title**, circular `.glass` icon buttons right. |
| **Primary Action** | Header button, inline composer, or keyboard shortcut. | Optional bottom-right `.accent-fill` action orb (`bottom: calc(6.5rem + env(safe-area-inset-bottom))`) or docked header CTA. |
| **Detail / Inspector** | Resizable right split rail (`320px–420px`) on `wide`, or slide-over panel on `laptop`. | Touch-draggable bottom `Sheet` (`rounded-t-[28px]`, `min(92dvh, 50rem)`). |
| **Row / Item Actions** | Right-click `ContextMenu` + hover controls. | Directional row swipe + tap-to-open sheet + `⋮` morph menu (suppress long-press menus where they fight scroll/drag). |
| **Date / Time / Wheel Pickers** | Anchored themed `Popover` or inline keyboard/drag dial. | Native OS `<input type="date|time">` (`pointer: coarse`) or docked picker sheet. |

---

## 2. Ambient, Companion & Overlay Shells (Islands, Menubar Popovers & HUDs)

When building a desktop island, menubar utility, floating media/timer companion, or picture-in-picture HUD (`:root[data-shell="island"]`), full-viewport chrome does not apply. Govern the surface with the **Four-State Attention Ladder**:

| State | Trigger | Footprint & Visual Density | Attention Contract |
| --- | --- | --- | --- |
| **1. Rest** | Default idle | Minimal pill/notch; widens subtly only for opted-in live activity (icon one side, tabular value the other). | **Asks nothing.** Near-zero CPU/GPU; live indicators toggleable in one tap. |
| **2. Glance** | System event (rare) | Expands briefly to show **one** meaningful transition (track change, timer done, upcoming event), then folds back automatically. | **Never steals focus** and never escalates into Open uninvited; ignoring it is always valid. |
| **3. Peek** | Pointer hover | Unfolds a calm summary of live state; leaving dismisses cleanly. | **Transient look.** Zero keyboard focus capture. |
| **4. Open** | Explicit click or global hotkey | Full interactive stage (symmetric alcoves, dials, segmented page switcher); dismisses on click-outside or `Escape`. | **Intentional engagement.** Takes keyboard focus only while editing inputs (`holdFocus`), hiding automatically during fullscreen apps/games by default. |

---

## 3. Liquid-Glass Bottom Dock & Magnetic `LensScrub`

On compact touch viewports (and inside `Segmented` switchers anywhere), primary selection uses a **floating refractive capsule** rather than an edge-to-edge opaque tab strip:

- **Dock Geometry:** `max-w-sm`, `rounded-full`, `p-1.5`, `.glass .glass-edge`, `padding-bottom: max(0.875rem, env(safe-area-inset-bottom))`, housing `3–5` primary destinations (`min-h-11`, `rounded-full`; optional central `.accent-fill` action orb marked `data-lens-exclude`).
- **Magnetic Lens Scrubbing (`LensScrub`):**
  1. Render an absolute `.dock-lens` capsule (`rounded-full`, `color-mix(in oklab, var(--accent-primary) 14%–20%, transparent)`, `.glass-edge`) behind the items.
  2. On coarse `pointerdown`, measure `[data-lens-item]` rects and lift lens `scale` to **`1.12`** via `SPRINGS.SNAP`.
  3. Once horizontal travel exceeds **`6px` (`SCRUB_SLOP`)**, track finger `x` continuously (`x - lensWidth / 2`) and highlight the nearest item center (skipping `[data-lens-exclude]`).
  4. On `pointerup`, return `scale` to `1` (`SPRINGS.SNAP`), glide `x` and `width` to the active rect via **`SPRINGS.GLIDE`**, suppress synthetic `click` for `400ms`, and commit selection.
  5. **Overflow & Route Continuity:** If `scrollWidth > clientWidth`, disable scrubbing and fall back to native `touch-pan-x` scrolling; cache resting `{ left, width }` across route switches so the lens glides smoothly instead of snapping.

---

## 4. Top-Bar Sheet Grammar & Rubber-Band Physics

### A. Top-Bar Sheet Header (No Bottom Cancel/Submit Bars)
Bottom `Cancel` / `Save` bars collide with home indicators and jump over virtual keyboards. Mobile sheets place navigation and commit controls in the **top header bar**:

```text
┌──────────────────────────────────────────────┐
│                   ───────                    │  <- 40×4px drag handle (peek sheets)
│  [ ✕ ]          Sheet Title          [ ✓ ]   │  <- min-h-14 (56px) header bar
├──────────────────────────────────────────────┤
│          Scrollable Sheet Content            │  <- overscroll-behavior: contain
│          (inputs >= 16px font-size)          │
└──────────────────────────────────────────────┘
```
- **Left slot:** `44×44px` circular `✕` close button (or `<` back chevron in sub-views, moving `✕` right).
- **Center slot:** Mathematically centered `20px` `Outfit` title (`truncate`) — render an `aria-hidden` `44×44px` spacer on the right whenever no confirm button is present so the title never drifts off-center.
- **Right slot (when confirming):** `44×44px` circular `.accent-fill` `✓` button (`onmousedown={(e) => e.preventDefault()}` so tapping `✓` never blurs an active input before commit runs).

### B. Sheet Drag & Velocity Thresholds (`SheetGesture`)
1. **Disambiguation (`SLOP = 8px`):** Ignore multi-touch and touches originating inside interactive inputs/sliders/`[data-sheet-no-drag]`. Yield to horizontal scroll if `|dx| > |dy|`; capture downward pull (`dy > 0`) only when the inner scroller is at `scrollTop <= 0`.
2. **1:1 Downward Pull + Upward Rubber-Band ($c = 0.55$):**
   $$y_{\text{rubber}}(d, h) = -\frac{0.55 \cdot |d| \cdot h}{h + 0.55 \cdot |d|}$$
3. **Coupled Scrim Alpha:** $\alpha_{\text{backdrop}}(y) = 1 - 0.65 \cdot \min(1, \max(0, y / h))$.
4. **Release (`100ms` rolling velocity $v$):** Dismiss if $y > \min(120, 0.25h) \lor v > 600\text{ px/s}$; expand (`peek` → `full`) if `onExpand` exists and $y_{\text{raw}} < -80\text{ px} \lor v < -600\text{ px/s}$; otherwise settle to $y = 0$ via `SPRINGS.GLIDE`.

---

## 5. Safe Areas, Virtual Keyboard & Standalone Polish

- **Viewport & Standalone Locks:** Include `viewport-fit=cover`, lock root overscroll in `standalone`/`fullscreen` display modes, and clamp edge chrome with `max()` (`padding-top: max(0.625rem, env(safe-area-inset-top))`, `padding-bottom: max(1rem, env(safe-area-inset-bottom))`, landscape `padding-inline` with `env(safe-area-inset-left/right)`).
- **Virtual Keyboard Adaptation:** Track `window.visualViewport` to pin open sheets cleanly above the software keyboard and collapse bottom safe-area padding (`padding-bottom: 0`) while an input is focused so no dead band sits above the keys.
- **Phone Header Glass Orbs (`< 768px`):** Icon-only header controls wear `44×44px` circular frosted glass (`rounded-full`, `blur(12px) saturate(1.4)`, `1px` subtle rim, `scale: 1.08` touch swell).
