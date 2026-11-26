# Apple-Style Adaptive Shell, Mobile Chrome & Sheet Physics

Tori Design does not "shrink a desktop web page onto a phone" with scattered `@media (max-width: 640px)` overrides. Instead, it **recomposes the entire application shell around viewport geometry × input modality** so desktop feels like a native macOS workspace and mobile feels indistinguishable from a fluid native iOS app.

---

## 1. The Input × Viewport Shell Matrix (`ShellMode`)

Raw CSS media queries (`sm:`, `md:`, `lg:`) only know window width — they cannot tell a `900px` desktop browser window driven by a precise mouse apart from a `900px` iPad driven by a finger.

### The Exact Classification Function
Evaluate both `width` (`window.innerWidth`) and `isTouch` (`matchMedia("(hover: none) and (pointer: coarse)").matches`):

```ts
export type ShellMode = "wide" | "laptop" | "tablet" | "phone";

export function getShellMode(width: number, isTouch: boolean): ShellMode {
  if (width >= 1440) return "wide";
  if (width >= 1120 || (!isTouch && width >= 768)) return "laptop";
  if (width >= 768) return "tablet";
  return "phone";
}

// Derived flags:
// isDesktop = mode === "wide" || mode === "laptop"
// isCompact = mode === "tablet" || mode === "phone"
```

**Why this formula matters:**
- **A mouse user gets the desktop UX at any window width `≥ 768px`** (`!isTouch && width >= 768` resolves to `laptop`, keeping hover tooltips, right-click context menus, popovers, and desktop headers intact in split-screen desktop windows).
- **A coarse-touch tablet (`768px–1119px`) gets `tablet` (`isCompact && isTouch`)**, activating touch-safe `44px` controls, bottom/peek sheets, and gesture navigation.
- **No raw breakpoint utilities (`sm:`, `md:`, `lg:`) for structural shell switching** inside feature components — branch cleanly on `ShellMode` (via framework store/hook or `data-shell` attribute on `<html>`), and preserve all active drafts, selections, and scroll positions across live resizes!

---

## 2. Shell Recomposition: Desktop vs Compact

| Architectural Slot | Desktop (`wide` / `laptop`) | Compact (`tablet` / `phone`) |
| --- | --- | --- |
| **Primary Navigation** | Left `Sidebar` (`224px` default, user-resizable `220px–480px`, collapsible to an `IconRail` on `laptop`). | Floating frosted-glass capsule **Bottom Dock** (`MobileTabBar`) + dedicated `Browse` hub route for secondary lists/tags/settings. |
| **Page Header** | `PageHeader`: `4.5rem` (`72px`) height, `px-6 lg:px-8`, icon + `20px` `Outfit` title + `·` inline metadata left, action tiles right. | `PhonePageHeader`: `safe-header-top`, `min-h-[52px]`, `< Back` label or micro section label above **`22px` `Outfit` title**, circular glass icon buttons right. |
| **Primary Creation** | Header `+` button, inline composer, or global keyboard shortcut (`N` / `Cmd+K`). | Bottom-right **Contextual Creation Orb** (`accent-fill` circle floating at `bottom: calc(6.5rem + env(safe-area-inset-bottom))`, hidden automatically during multi-select). |
| **Item Detail / Inspector** | Persistent resizable right split rail (`320px` default, `420px` max) on `wide`, or right slide-over `sheet-side` panel on `laptop`. | Touch-draggable `UtilitySheet` / `ResponsiveOverlayPanel` rising from the bottom (`rounded-t-[2rem]`, `min(92dvh, 48rem–52rem)`). |
| **Contextual Item Actions** | Right-click `ContextMenu` + hover action buttons. | Swipe-row actions + tap-to-open detail sheet + `⋮` morph menu (**disable** desktop right-click/long-press context menus on tasks if they conflict with scroll/drag). |
| **Date & Time Pickers** | Custom themed calendar/time `Popover` anchored to trigger. | Native OS `<input type="date|time">` picker (`pointer: coarse`) or docked `PickerSurface` sheet. |

---

## 3. The Liquid-Glass Bottom Dock & Magnetic Lens Scrubbing

On compact viewports, primary navigation is **not** an opaque edge-to-edge strip glued to the bottom edge. It is a **floating translucent capsule** (`max-w-sm`, `rounded-full`, `p-1.5`, `.glass .glass-edge`, padded above the home indicator via `padding-bottom: max(0.875rem, env(safe-area-inset-bottom))`):

- **Symmetric 4 + Center Orb Layout:** Place 4 primary destinations (`min-h-11`, `rounded-full`, `22px` icons shifting `strokeWidth` from `1.75` inactive → `2.5` active) split `2` left and `2` right around an optional center `52px` (`size-13`) `.accent-fill` action/assistant orb (`data-lens-exclude`).
- **Magnetic Lens Scrubbing (`LensScrub`) — Used on Bottom Docks & `SegmentedControl`s:**
  1. Render an absolute `.dock-lens` pill (`rounded-full`, `color-mix(in srgb, var(--accent-primary) 14%, transparent)` → `20%` when held, `.glass-edge`) behind the items.
  2. On coarse `pointerdown`, measure `[data-lens-item]` bounding spans and scale the lens to **`1.12`** via `SPRINGS.SNAP`.
  3. Once horizontal travel exceeds **`6px` (`SCRUB_SLOP`)**, enter scrub mode: clamp lens `x` continuously to the finger (`x - lensWidth / 2`) and highlight the nearest item center (skipping any `[data-lens-exclude]` center orb).
  4. On `pointerup`, return `scale` to `1` (`SPRINGS.SNAP`), glide `x` and `width` to the target item's exact rect via **`SPRINGS.GLIDE`**, swallow the synthetic `click` event for `400ms`, and commit navigation!
  5. **Overflow fallback:** Observe `scrollWidth > clientWidth` via `ResizeObserver`; if a `SegmentedControl` overflows its container, automatically disable scrubbing and fall back to `touch-pan-x` native horizontal scrolling.
  6. **Cross-route continuity:** Cache the lens's resting `{ left, width }` by key (`rememberAs: "dock"`) so remounting across routes glides from the previous tab rather than snapping.

---

## 4. Apple-Grade Sheet Anatomy & Gesture Physics

### A. The `UtilitySheet` Header Grammar (No Bottom Submit Bars!)
On mobile, bottom `Cancel` / `Save` button rows fight the home indicator, waste vertical scroll space, and jump awkwardly over the virtual keyboard. Every mobile sheet uses **top-bar navigation**:

```
┌──────────────────────────────────────────────┐
│                   ───────                    │  <- 40×4px drag handle (peek mode only)
│  [ ✕ ]          Sheet Title          [ ✓ ]   │  <- min-h-14 (56px) header bar
├──────────────────────────────────────────────┤
│                                              │
│          Scrollable Sheet Content            │  <- overscroll-behavior: contain
│          (inputs >= 16px font-size)          │
└──────────────────────────────────────────────┘
```
- **Left slot:** `44×44px` rounded-full `✕` close button (`bg-ground-surface/70`) — or `<` (`ChevronLeft`) when drilled into a sub-page (in which case `✕` moves to the right slot).
- **Center slot:** Centered `20px` `Outfit` `<h2>` (`truncate`) + optional `14px` soft subtitle. **Optical centering rule:** When the right slot has no confirm button, render an `aria-hidden` `44×44px` (`size-11`) invisible spacer on the right so the title stays mathematically centered!
- **Right slot (when editing/confirming):** `44×44px` circular `.accent-fill` `✓` (`Check`) button (`onMouseDown={e => e.preventDefault()}` so tapping `✓` never blurs an active input before its commit handler runs!).

### B. Exact Sheet Drag & Rubber-Band Physics (`SheetGesture`)
Never hand-roll naive `touchmove` handlers per modal. Centralize sheet dragging with these exact physics:

1. **Gesture Disambiguation (`SLOP = 8px`):**
   - Ignore multi-touch (`touches.length !== 1`).
   - Ignore touches starting inside interactive controls (`input, textarea, select, [contenteditable], [role="slider"], [data-sheet-no-drag], [data-dnd-draggable]`).
   - Once movement exceeds `8px`: if `|dx| > |dy|`, yield to native horizontal swipe/scroll. If `dy > 0` (pulling down), capture **only** if there is no inner vertical scroller or `scroller.scrollTop <= 0`. If `dy < 0` (pulling up), capture only if not scrolling inner content.
2. **1:1 Downward Tracking + Upward Rubber-Banding:**
   - For `dy > 0`: translate sheet `y = dy` 1:1 with the finger.
   - For `dy < 0` (pulling past top): apply progressive Apple rubber-band resistance ($c = 0.55$):
     $$y_{\text{rubber}}(d, h) = -\frac{0.55 \cdot |d| \cdot h}{h + 0.55 \cdot |d|}$$
3. **Live Scrim Coupling:** Tie backdrop overlay opacity continuously to sheet position:
   $$\alpha_{\text{backdrop}}(y) = 1 - 0.65 \cdot \min\!\left(1, \max\!\left(0, \frac{y}{h}\right)\right)$$
4. **Velocity Window & Release Thresholds:**
   - Sample `{ t, y }` over a rolling **`100ms`** window to compute release velocity $v$ in `px/s`.
   - **Dismiss** if $y > 0$ and $\big(y > \min(120, 0.25h) \lor v > 600\text{ px/s}\big)$.
   - **Expand (`peek` → `focus` full-screen)** if an `onExpand` handler exists and $\big(y_{\text{raw}} < -80\text{ px} \lor v < -600\text{ px/s}\big)$.
   - Otherwise, settle cleanly back to $y = 0$ using **`SPRINGS.GLIDE`**.

---

## 5. Safe Areas, Virtual Keyboard & Standalone PWA Polish

- **Viewport & Standalone Locks:**
  - `<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover" />`
  - Lock overscroll bounce in installed PWAs/desktop shells (`@media (display-mode: standalone), (display-mode: fullscreen) { html, body { overscroll-behavior: none; } }`) and suppress grey tap flashes (`-webkit-tap-highlight-color: transparent; touch-action: manipulation;`).
- **Safe-Area Utilities:** Never use raw `pt-4` / `pb-4` on screen-edge chrome; always clamp with `max()`:
  - `.safe-header-top { padding-top: max(0.625rem, env(safe-area-inset-top)); }`
  - `.safe-bottom { padding-bottom: max(1rem, env(safe-area-inset-bottom)); }`
  - Horizontal landscape notch safety on sheets/docks: `padding-inline: max(1rem, env(safe-area-inset-left)) max(1rem, env(safe-area-inset-right));`
- **Virtual Keyboard Collapse:** Track `window.visualViewport` height/offset on mobile sheets (`useKeyboardInset`) to pin the sheet above the software keyboard, and collapse bottom safe-area padding (`padding-bottom: 0`) via `:has(input:focus, textarea:focus, [contenteditable="true"]:focus)` while typing so zero dead gap sits above the keys.
- **Phone Header Glass Circles (`< 768px`):** Standalone icon-only buttons inside headers automatically wear circular frosted glass (`border-radius: 9999px; corner-shape: round; backdrop-filter: blur(12px) saturate(1.4); border: 1px solid color-mix(in srgb, var(--ink-primary) 14%, transparent)`) with a `scale: 1.08` touch swell — giving mobile toolbars unmistakable iOS/visionOS tactile clarity.
