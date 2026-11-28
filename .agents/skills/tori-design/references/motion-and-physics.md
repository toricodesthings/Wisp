# Motion Physics, Pointer Dualism & Lifecycle Performance

In Tori Design, **motion is physical and causal — it shows mass, spatial origin, and immediate acknowledgment of touch**. It never loops to beg for attention, bounces gratuitously on hover, or delays user input by a single millisecond.

---

## 1. The Animation Decision Gate & Slop Bans

Pass every candidate animation through this frequency filter before writing a single keyframe:

| Interaction Frequency | Rule |
| --- | --- |
| **100+ times/day** (keyboard shortcuts, command palette open, roving arrow-key focus, typing) | **Zero animation (`0ms`).** Animating keyboard-driven focus or switching makes an instrument feel laggy. |
| **Dozens of times/day** (press states, hover highlights, toggles, gliders, menus, inline reveals) | **Crisp & sub-200ms (`80ms–200ms`).** Instant launch (`--ease-out-expo` or `--spring-snap`), zero hover overshoot. |
| **Occasional spatial transitions** (island unfold/fold, sheets, side panels, column swipes, toasts) | **Physical & interruptible (`200ms–450ms`).** Damped springs with real mass; exits finish faster than entrances. |
| **Ambient / Environmental** (precipitation drift, sky light, active progress sheen, companion blink) | **Calm, compositor-only, tied to live state, paused automatically when hidden/stale, disabled under reduced motion.** |

### Hard Motion Bans (AI Slop Tells)
- **No gratuitous infinite loops:** Ban `animate-pulse`, `animate-ping`, breathing neon glows, shimmering headings, floating/bobbing cards, and scroll-jacking parallax on static content. (A live status dot or active weather sky may move subtly **only** while genuinely live, freezing immediately when paused or stale.)
- **No `hover:scale` card jumps or bouncy UI:** Hovering a card or row shifts surface tint or specular rim (`140ms`) — never scales cards up across neighbors or wobbles with undamped springs.
- **No multi-directional load circus:** At most **one** calm entrance on initial page load (`6px–12px` rise + fade over `300ms–450ms`, `40ms–60ms` stagger across `≤ 6` items) — never cards flying in from four directions.
- **Never start from `scale(0)` or lock input:** Nothing physical materializes from zero volume (`scale: 0.95–0.96` minimum), and every transition remains clickable/interruptible mid-flight.

---

## 2. The Two-Engine Motion Architecture

Use **CSS** for state transitions and predetermined spring morphs (compositor-driven even under main-thread load), and **JS velocity springs** strictly where live pointer velocity, drag projection, or mid-flight re-targeting is required.

### A. Canonical CSS Curves & Pre-Sampled `linear()` Springs
```css
:root {
  --ease-out-expo: cubic-bezier(0.16, 1, 0.3, 1);      /* Crisp UI snap: fast launch, long cushioned settle */
  --ease-out-quart: cubic-bezier(0.25, 1, 0.5, 1);     /* Hover gliders, micro-popovers, soft fades */
  --ease-in-out-quart: cubic-bezier(0.76, 0, 0.24, 1); /* Symmetric on-screen morphs */
  --ease-sheet: cubic-bezier(0.32, 0.72, 0, 1);        /* Native sheet deceleration */

  --spring-snap: 400ms linear(0, 0.2271, 0.5535, 0.7826, 0.9088, 0.9679, 0.9918, 0.9997, 1.0015, 1.0013, 1.0008, 1, 1);
  --spring-glide: 500ms linear(0, 0.0953, 0.2805, 0.4696, 0.6291, 0.7511, 0.8386, 0.8986, 0.9383, 0.9636, 0.9792, 0.9886, 0.9941, 0.9972, 0.9988, 0.9996, 1);
}
```
- **Never use `ease-in` on entering UI:** `ease-in` stalls on frame 1 right when the eye looks for acknowledgment (`--pop-out` exit is the lone exception).
- **Never write `transition: all` / `transition-all`:** Name exact properties (`background-color`, `border-color`, `box-shadow`, `color`, `opacity`, `translate`, `scale`, `filter`).

### B. Velocity-Inheriting JS Springs (`SPRINGS`)
Standardize interactive gesture physics on **two** damped presets — never invent ad-hoc stiffness/damping per component, and **keep `bounce ≤ 0.15`** on standard UI controls (ambient desktop islands morphing their outer glass shell may use a dedicated `--ease-unfold` / `--ease-fold` `linear()` spring with gentle `≤ 0.22` settle):

| Preset | Parameters (`visualDuration` + `bounce`) | Physics Equivalent | Primary Uses |
| --- | --- | --- | --- |
| **`SNAP`** | `{ type: "spring", visualDuration: 0.20, bounce: 0.10 }` | `dampingRatio ≈ 0.88`, `response: 0.20s` | Lens press/release scale, quick snap-backs, tactile toggles |
| **`GLIDE`** | `{ type: "spring", visualDuration: 0.32, bounce: 0.06 }` | `dampingRatio ≈ 0.93`, `response: 0.32s` | Sheet settle, segmented/dock glider travel, column swipe paging |

---

## 3. Pointer-Modality Dualism (Signature Tactile Craft)

A desktop mouse is a `1px` cursor that leaves the button visible; a human thumb is a `~45px` pad that **occludes small controls**. Adapt feedback via `@media (pointer: fine)` vs `@media (pointer: coarse)`:

### A. Dual Press Physics (`.press`)
- **Fine pointer (`mouse` / trackpad):** Pressing scales **inward** (`scale: 0.98` or `0.97` on compact tiles over `80ms–160ms`), like a precision keycap depressing.
- **Coarse touch (`finger`):** Pressing **swells outward and brightens** (`scale: 1.05` on standard controls, `scale: 1.08` on circular glass header icons, `scale: 1.025` on full-width bars + `filter: brightness(1.08)` on `--spring-snap`) so a luminous rim peeks around the thumb.

### B. Dual Floating Menu Entrance (`.morph-surface`)
- **Fine pointer:** Pops cleanly from `--transform-origin` (`opacity: 0.85 -> 1`, `scale: 0.96 -> 1` in `140ms var(--ease-out-quart)`).
- **Coarse touch:** Positions over its trigger, hides the underlying trigger (`opacity: 0`), and **morphs open from the trigger's exact bounds and radius** via `clip-path: inset(... round var(--morph-from-radius))` (`140ms var(--ease-out-expo)`), folding back on close (`130ms`). Guard against the opening tap's `pointerup`/`click` (`< 350ms` unless pointer dragged) so releasing the thumb never fires an item accidentally.

### C. Hover Gate & Gliding Selection (`Glide`)
- Gate hover effects behind `@media (hover: hover)` (and `@media (hover: hover) and (pointer: fine)` for hover gliders) so touch taps never leave sticky hover ghosts.
- When moving across adjacent tabs, segmented items, or forecast days, snap the hover highlight to the initial hovered slot (`opacity: 0 -> 1` with `translate` transition disabled on frame 1), then enable `translate 200ms cubic-bezier(0.23, 1, 0.32, 1)` on `requestAnimationFrame` so subsequent moves glide laterally from item to item instead of flying in from slot 0.

---

## 4. Expand/Collapse (`Reveal`) & Directional View Transitions

- **Unified `Reveal`:** Animate inline accordions and trays smoothly (`height: 0 <-> auto` or `grid-template-rows: 0fr <-> 1fr` + `opacity: 0 <-> 1` over `200ms var(--ease-out-expo)`, `overflow: hidden`). For OS windows that resize to fit morphing glass (such as desktop islands), expand the host window *before* unfolding and shrink it *after* the fold spring settles so glass edges never clip.
- **Mobile Push Transitions:** On coarse touch hierarchical drill-downs, slide the incoming view `translate: 100% 0 -> 0` (`280ms var(--ease-sheet)`) while parallaxing the outgoing view `translate: -30% 0` (`brightness(0.8)`), keeping persistent bottom chrome rock-steady via `view-transition-name: dock`.

---

## 5. Compositor Discipline & Lifecycle Hygiene

1. **Compositor-Only Frame Loops:** Continuous or gesture-driven animations touch **only** `transform` (`translate`, `scale`, `rotate`), `opacity`, or `clip-path` — **never** `width`, `height`, `top`, `left`, `margin`, or per-frame `backdrop-filter` / `blur()`.
2. **The `<svg>` Wrapper Rule:** Browsers often repaint `<svg>` transform animations on CPU. Wrap moving SVGs inside a plain `<div>` and animate `translate`/`scale`/`opacity` on the wrapper; bake static SVG glow filters once rather than animating filter primitives.
3. **Leaf-Direct Style Writes:** Never update `--drag-y` or `--cursor-x` per frame on a high-level container (which invalidates styles across the entire subtree). Write `el.style.translate` / `el.style.transform` directly on the leaf element.
4. **Scroll-Driven Edge Masks (`.fade-scroll-y`):** Feather top/bottom scroll edges via CSS `animation-timeline: scroll(self block)` + `@property` mask stops instead of main-thread scroll listeners or hard `1px` borders.
5. **Zero Idle Drain (Automatic Lifecycle Pausing):**
   - Run `requestAnimationFrame` loops **only** while their view is mounted, visible, and actively running (e.g., an active stopwatch or visible canvas), cancelling immediately on pause/unmount.
   - Pause CSS ambient loops behind modal scrims (`body:has(.layer-system-dialog, .layer-route-backdrop, .layer-stacked-backdrop) .ambient-loop`), during cold boot (`[data-startup-hidden]`), when the window/tab is unfocused (`:root[data-away]`), or when data is stale.

---

## 6. Three-Signal Accessibility Adaptation

1. **Reduced Motion (`prefers-reduced-motion: reduce`, `[data-motion="reduced"]`, or `:root[data-calm="true"]`):** Collapse spring travel, slides, and scale presses to `1ms` (or gentle `150ms` opacity crossfades) and freeze ambient loops in a calm static pose — while keeping color/opacity state feedback clear.
2. **Reduced Transparency (`prefers-reduced-transparency: reduce`):** Raise `--glass-fill`, `--card-tint`, and `--floating-tint` to near-opaque (`92%–98%`) and disable `backdrop-filter`.
3. **Forced Colors (`@media (forced-colors: active)`):** Preserve explicit `1px–2px` `CanvasText` / `Highlight` borders on active indicators, toggles, and focus rings so state never depends on fills alone.
