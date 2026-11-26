# Motion Physics, Pointer Dualism & Lifecycle Performance

In Tori Design, **motion explains spatial causality — what opened, where an item went, or that the surface heard your touch**. It never exists to show off, reward routine clicks with confetti, or delay user input by a single millisecond.

---

## 1. The Animation Decision Gate

Before animating any element, pass it through this frequency filter:

| Interaction Frequency | Rule |
| --- | --- |
| **100+ times/day** (keyboard shortcuts, command palette open, roving arrow-key focus, typing) | **Zero animation (0ms).** Animating keyboard-initiated actions makes the app feel sluggish and laggy. |
| **Dozens of times/day** (press feedback, hover highlights, checkboxes, menus, inline reveals) | **Crisp & sub-200ms (`80ms–200ms`).** Instant start (`ease-out-expo` or `SNAP` spring), zero overshoot on hover. |
| **Occasional spatial transitions** (sheets, side panels, view-mode switches, column swipes, toasts) | **Physical & interruptible (`200ms–320ms`).** Symmetric enter/exit trajectories, velocity-aware springs for drags. |
| **Ambient / Narrative** (hero scenes, live time-line sheen, empty-state gentle sway) | **Ultra-calm, compositor-only (`4s–6.5s`), paused automatically when obscured or unfocused, disabled under reduced motion.** |

**Golden Rule of Interruptibility:** Never lock input during an animation, and never start a transition from `scale(0)` (nothing in nature materializes from zero volume — popovers/modals start at `scale: 0.95–0.96` + `opacity: 0–0.85`).

---

## 2. The Two-Engine Motion Architecture

Use **CSS** for predetermined state transitions (runs on the compositor thread even while the main JS thread is busy hydrating or rendering data), and **JS springs** strictly where live pointer velocity, scrubbing, or mid-drag re-targeting is required.

### A. Canonical CSS Curves & Timings
```css
:root {
  --ease-out-expo: cubic-bezier(0.16, 1, 0.3, 1);      /* Primary UI snap: fast launch, long cushioned settle */
  --ease-out-quart: cubic-bezier(0.25, 1, 0.5, 1);     /* Soft fades, hover lifts, micro-popovers */
  --ease-in-out-quart: cubic-bezier(0.76, 0, 0.24, 1); /* On-screen morphing or symmetric travel */
  --ease-sheet: cubic-bezier(0.32, 0.72, 0, 1);        /* iOS native sheet deceleration curve */

  --duration-fast: 150ms;
  --duration-normal: 200ms;
  --duration-smooth: 300ms;
  --duration-expressive: 450ms;

  --morph-in: 140ms var(--ease-out-expo);
  --morph-out: 130ms var(--ease-out-quart);
  --pop-in: 140ms var(--ease-out-quart);
  --pop-out: 150ms ease-in;
  --sheet-in: 280ms var(--ease-sheet);
  --sheet-out: 200ms var(--ease-sheet); /* Exits are always faster than entrances! */
}
```
- **Never use `ease-in` on entering UI:** `ease-in` hesitates on frame 1 — the exact millisecond the user is watching for confirmation. (`--pop-out` is the sole exception, where a `150ms` exit tucks away cleanly.)
- **Never write `transition: all`:** Explicitly list properties (`color, background-color, border-color, box-shadow, opacity, transform` or individual `translate`, `scale`). `transition: all` accidentally animates layout properties on resize and causes jank.

### B. Pre-Sampled CSS `linear()` Springs (Off-Main-Thread Physics)
For CSS-only tactile interactions (like `.press`), encode critically/lightly damped springs using modern CSS `linear()`:
```css
--spring-snap: 400ms linear(0, 0.2271, 0.5535, 0.7826, 0.9088, 0.9679, 0.9918, 0.9997, 1.0015, 1.0013, 1.0008, 1, 1);
--spring-glide: 500ms linear(0, 0.0953, 0.2805, 0.4696, 0.6291, 0.7511, 0.8386, 0.8986, 0.9383, 0.9636, 0.9792, 0.9886, 0.9941, 0.9972, 0.9988, 0.9996, 1);
```

### C. Velocity-Inheriting JS Springs (`SPRINGS`)
When driving interactive gestures in JS (Motion / Framer Motion, Svelte `Spring`, VueUse/Popmotion, or custom RK4 solver), standardize on **two** house springs — **never** invent per-component stiffness/damping numbers, and **never exceed `bounce: 0.15`**:

| Preset | Parameters (Apple / Motion `visualDuration` + `bounce`) | Equivalent Physics Approx. | Use Cases |
| --- | --- | --- | --- |
| **`SNAP`** | `{ type: "spring", visualDuration: 0.20, bounce: 0.10 }` | `dampingRatio ≈ 0.88`, `response: 0.20s` | Lens press/release scale, quick snap-backs, micro-toggles |
| **`GLIDE`** | `{ type: "spring", visualDuration: 0.32, bounce: 0.06 }` | `dampingRatio ≈ 0.93`, `response: 0.32s` | Sheet settle, dock/segmented lens travel, swipeable column paging |

---

## 3. Pointer-Modality Dualism (Signature Tactile Craft)

A mouse cursor is a 1px arrow that does not cover the button; a human thumb is a ~45px pad that **completely occludes small controls**. Tori Design adapts feedback physics to the active pointer via `@media (pointer: fine)` vs `@media (pointer: coarse)`:

### A. Dual Press Physics (`.press`)
- **Fine pointer (`@media (pointer: fine)`):** Pressing scales **inward** (`scale: 0.98` over `80ms–160ms`), mimicking a physical keycap depressing under the cursor.
- **Coarse touch (`@media (pointer: coarse)`):** Pressing **swells outward and brightens** (`scale: 1.05` on standard buttons, `scale: 1.08` on phone glass icon circles, `scale: 1.025` on full-width `.w-full` bars + `filter: brightness(1.08)` on `--spring-snap`) so a luminous rim peeks *out from beneath the user's thumb*!

### B. Dual Floating Menu Entrance (`.morph-surface`)
Menus, selects, and popovers use **CSS animations only** (never JS springs):
- **Desktop (`@media not (pointer: coarse)`):** Pops out of the anchor's `--transform-origin` (`opacity: 0.85 -> 1`, `scale: 0.96 -> 1` in `140ms var(--ease-out-quart)`).
- **Coarse Touch (`@media (pointer: coarse)`):** Translates directly over its trigger (`translate: 0 calc(-1 * var(--anchor-h) - var(--side-gap))`), fades the underlying trigger to `opacity: 0`, and **morphs open from the trigger's exact dimensions and corner radius** using animated `clip-path: inset(top right bottom left round var(--morph-from-radius))` (`140ms var(--ease-out-expo)`), reversing back into the pill on close (`130ms`)!
  - **Opening-Release Guard:** When a touch menu covers its trigger on `pointerdown`, ignore the `pointerup`/`click` of that same opening tap (`< 350ms` or until pointer moves) so lifting the thumb doesn't accidentally fire the menu item sitting where the trigger was.

### C. Touch Hover Gate
Touch browsers synthesize sticky `:hover` states on tap. Gate any scale/translate hover effects behind `@media (hover: hover) and (pointer: fine)`.

---

## 4. Expand/Collapse (`Reveal`) & Directional View Transitions

- **Unified `Reveal` primitive:** Every inline accordion, "More options" tray, or subtask list animates `height: 0 <-> auto` paired with `opacity: 0 <-> 1` over `200ms var(--ease-out-expo)` with `overflow: hidden` (using Motion, WAAPI, or `interpolate-size: allow-keywords` / `0fr -> 1fr` grid rows). Never snap conditional sections abruptly in and out of flow.
- **Native-Style Mobile Push Transitions:** On coarse touch (`@media (pointer: coarse)`), hierarchical drill-down navigation triggers the View Transitions API with `data-nav-push` on `:root`:
  - Incoming page slides in (`translate: 100% 0 -> 0` over `--sheet-in` `280ms`).
  - Outgoing page parallaxes `translate: -30% 0` with `filter: brightness(0.8)`.
  - Isolate persistent bottom chrome (`view-transition-name: dock`) so the glass tab bar stays rock-steady while screens push behind it.

---

## 5. Compositor Discipline & Lifecycle Hygiene

### Hard GPU & Layout Rules
1. **Composite-only loops:** Any continuous or scroll-driven animation may touch **only** `transform` (`translate`, `scale`, `rotate`), `opacity`, or `clip-path`.
2. **The `<svg>` Wrapper Rule:** Chrome does not hardware-composite transforms directly on `<svg>` elements, and animating child `<path>`/`<g>` attributes repaints every frame. **Wrap moving SVGs in a plain `<div>` and animate `translate`/`scale`/`opacity` on the wrapper.**
3. **Never write custom properties per frame on containers:** Updating `--drag-y` or `--parallax-x` on a parent recalculates styles for every descendant node on every vsync. Write `element.style.transform` / `element.style.translate` directly on the promoted leaf element!
4. **Paint filters once:** Never animate `filter: blur(...)` or `mix-blend-mode` on a looping element. Paint glows/halos once onto a static child layer and move that layer via `transform` alone.
5. **Scroll-Driven Edge Masks over JS Scroll Listeners:** Use CSS `animation-timeline: scroll(self block)` with `@property` mask stops (`.fade-scroll-y`, `.fade-scroll-x` in `backbone.css`) so scroll containers softly feather their top/bottom edges without hard `1px` borders or main-thread scroll handlers.

### Automatic Lifecycle Pausing (Zero Wasted Battery)
Infinite ambient animations (live time-line sheens, status pulses, decorative particles, hero loops) **must** pause automatically whenever they cannot or should not be seen:
- **Overlay open:** `body:has(.layer-system-dialog, .layer-route-backdrop, .layer-room-sheet-backdrop) .ambient-anim { animation-play-state: paused !important; }`
- **Cold startup:** `[data-startup-hidden] * { animation-play-state: paused !important; }`
- **Window/tab hidden or blurred:** Track `visibilitychange` + `blur`/`focus` to toggle `data-away` on `<html>`, binding `:root[data-away] { --ambient-play-state: paused; }`.
- **Offscreen editorial sections:** Apply `content-visibility: auto` + `contain-intrinsic-size` to below-the-fold storytelling sections. Avoid live `IntersectionObserver`s alongside heavy transform loops in Chromium (where an active observer forces a main-thread check per vsync); use a lightweight cached-bounds `scroll`/`resize` listener instead when needed.

---

## 6. Three-Signal Accessibility Adaptation

Respect OS accessibility preferences **and** provide an in-app user override (`data-motion="system | full | reduced"`):

1. **`prefers-reduced-motion: reduce` (or `[data-motion="reduced"]`):**
   - Collapse spatial slides, bounces, push transitions, and spring travel to `1ms` / instant or gentle `150ms–200ms` opacity cross-fades.
   - Freeze all infinite sheens, spins, and ambient drifts at a calm static pose (`animation: none; opacity: 0.45;`).
   - Preserve non-vestibular color/opacity state changes so causality remains clear!
2. **`prefers-reduced-transparency: reduce`:** Increase surface tint opacity toward `95%–100%` and disable `backdrop-filter`.
3. **`@media (forced-colors: active)`:** Ensure active blocks, focus indicators, and progress fills carry explicit `1px–3px solid Highlight` / `CanvasText` borders so meaning never relies solely on background gradients.
