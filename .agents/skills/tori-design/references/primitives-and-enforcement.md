# UI Primitives, Accessibility Floor & Lint Enforcement

Every interactive control in Tori Design is built **once** as a shared primitive (`ui/primitives/`) and reused everywhere. Feature components supply **layout placement, size choice, and content** — never restyling a primitive's fill, border, focus ring, or hover physics ad hoc.

---

## 1. Core Primitive Specifications

### A. Buttons (`Button` & Editorial `ButtonLink`)
- **Base Contract:** `inline-flex items-center justify-center gap-2 font-display font-medium whitespace-nowrap cursor-pointer select-none` + `.press` tactile physics + global `:focus-visible` ring. All buttons on a screen share consistent geometry — never drop sharp rectangular buttons beside capsule/squircle controls.
- **Variants:**
  - `lit` / `primary` (`.accent-fill` / `.lit`): `--primary-foreground` / `--accent-ink` over `180deg` `oklab` top-lit gradient, `inset 0 1px 0` specular top highlight, subtle bottom lip, and soft tone-tinted shadow. *(Used **once** per view/stage for the primary action!)*
  - `control` / `secondary` (`.surface-control`): Calm neutral surface tint + `inset 0 1px 0` `8%` white catchlight + `6%–8%` ink hover lift (`selected` state adds a crisp `1px` `50%` `--accent-primary` inner ring, never a neon outer glow).
  - `ghost` / `quiet`: Transparent fill, `--ink-soft` → `--ink-primary` + subtle hover wash (marketing `Log in` links stay quiet text beside one primary nav button; editorial links reveal a `1px` underline).
  - `danger`: `10%–15%` `--feedback-error` wash + `--feedback-error` label; solid `--feedback-error` fill reserved strictly for the final destructive confirmation button.
- **Sizes & Optical Icon Balance:**
  - `chip`: `26px–28px` height (`padding: 0 10px`, `12px` type) on fine-pointer desktop instruments; expand hit area to `44px` on coarse touch.
  - `sm`: `32px–36px` fine-pointer toolbar height (`44px` on coarse touch), `px-3.5`, `rounded-lg` (`8px`) or capsule.
  - `md`: `40px–44px`, `px-4` to `px-5`, `rounded-xl` (`12px`) or capsule, `14px–15px`. *(Optical padding rule: when a button leads with an icon, add `+4px` trailing padding on the far side — e.g., `14px` start / `18px` end — so the glyph's visual weight balances!)*
  - `lg`: `44px–48px`, `px-6` to `px-8`, `rounded-2xl` (`16px`) or capsule, `15px–16px`, `--press-scale: 1.025`.
  - `round` / `icon` (`number` diameter or `size-11`): True `9999px` circular button (`38px–58px` on desktop stages, `≥ 44×44px` on touch; frosted `.glass` orb on `< 768px` headers).

### B. Segmented Switcher (`Segmented` + `Glide` / `LensScrub`)
- **Outer Track:** Recessed `.surface-control` or `--track` capsule/squircle (`p-1`, `role="radiogroup"` or `role="tablist"` where semantically appropriate; use dedicated `Tabs` for top-level page navigation).
- **Active Glider:** Sliding `.glass-edge` / specular indicator driven by `LensScrub` / `Glide` (`translate` + `width` over `200ms–220ms`), supporting click, roving arrow keys, and coarse-touch horizontal scrubbing.

### C. Keycaps (`<kbd>`) & Passive Counts
- Render keyboard shortcuts as tactile `<kbd>` caps (`12px`, `padding: 3px 8px`, `border-radius: 7px`, `.surface-item` fill, `--ink-soft`, `inset 0 -1px 0 var(--glass-edge-line)`).
- Render sidebar/tab counts and metadata as quiet `tabular-nums` `--ink-muted` text — **never** glowing neon badge pills.

### D. Floating Menus & The `⋮` Overflow Grammar
`DropdownMenu`, `ContextMenu`, `Select`, and `Popover` share `.surface-floating .layer-floating-ui .glass-edge .morph-surface` (`12px` outer radius, `4px` padding → `8px` concentric item radius, `min-w-[200px]`, `8px` viewport collision margin):
- **Menu Item:** `flex items-center gap-2 px-3 py-2.5 text-[15px] rounded-lg` + `8%` `--ink-primary` hover/highlight wash. The primitive owns the `8px` icon–label gap and `16px` icon box — callers never add ad-hoc icon margins.
- **At most one `⋮` (`EllipsisVertical`) menu per view header**, ordered strictly:
  1. `11px` uppercase `--ink-muted` group label (**no icon**)
  2. Embedded `Segmented` view switcher (if applicable)
  3. Radio sort items (`Check`)
  4. Inline `Switch` visibility rows (`pointer-events-none` thumb track on `inline-end` — never nested bordered boxes)
  5. `1px` `--border-subtle` divider + bottom `--feedback-error` destructive row

### E. Dialogs vs. AlertDialogs
- Share `.surface-dialog .layer-system-dialog` (`rounded-[28px]`, `p-6`, `gap-4`) above a `bg-black/55` scrim (`200ms` in / `150ms` out).
- **Desktop:** Centered (`max-w-lg`), `scale: 0.96 -> 1` + fade.
- **Touch Phone:** Standard `Dialog` docks as a draggable bottom sheet (`rounded-t-[28px]`); destructive `AlertDialog` floats inset (`inset-x-4 bottom-[max(1rem,env(safe-area-inset-bottom))]`) so high-consequence choices feel unmistakably distinct. Never render two `Cancel`/`✕` controls simultaneously (`:has([data-dialog-footer]) > [data-dialog-x] { display: none; }`).

### F. Composite Focus Containers (`[data-focus-container]`)
Mark composite input shells (search bars, command boxes, inline duration editors) with `data-focus-container`: suppress inner `<input>:focus-visible` rings and illuminate the **outer** shell via `:focus-within` (`1px` accent/specular rim + `4px` `10%` accent halo). Auto-focus inside `requestAnimationFrame` with `{ preventScroll: true }`.

### G. Toasts (`.tori-toast`) & The "Where Did It Go?" Rule
- **Silence when obvious:** Never toast actions whose result is already visible at the pointer (toggling a switch, editing text in place).
- **Toast only when:** (1) an action fails (`Couldn't <verb> <noun>` + retry), (2) an item leaves the active view (name it, state where it went, and attach a `7000ms` **Undo** chip), or (3) an invisible background job completes (copied, exported, update ready).
- **Anatomy:** `.tori-toast` (`16px–20px` squircle, `blur(18px)`, subtle corner wash, `14.4px` `Outfit` title, `≤ 38ch` `Sora` detail, capsule action chip, and a `2px` bottom progress bar that pauses on hover, focus, or touch hold).

### H. Accessible Tooltips (`<Tip>`)
- **Ban native HTML `title="..."` attributes** everywhere except `<iframe>` (native tooltips lag, lack styling, fail on touch, and drop keyboard users).
- Pair every icon-only button with an explicit `aria-label` and optional `<Tip>` (`140ms` `scale(0.96 -> 1)`, `0ms` instant handoff between warm adjacent controls, `pointer-events: none` on wrapper, suppressed on touch-first pointers, and **never** hiding essential information solely inside a tooltip).

---

## 2. Non-Negotiable Accessibility Floor

1. **Touch Targets `≥ 44×44px`:** Guarantee `44×44px` minimum hit area on coarse pointers (using invisible hit padding or negative margins when visual chrome is compact).
2. **Semantic DOM & Contrast (`≥ 4.5:1`):** Real `<button type="button">` for actions, real `<a href>` for links, labelled inputs, `≥ 4.5:1` contrast on text and accent fills (adjusting `--primary-foreground` dark/light accordingly), and distinct table/list row states (header, active, selected, keyboard-focused).
3. **Focus Restoration & Visible `:focus-visible`:** Restore focus (`{ preventScroll: true }`) to the trigger whenever a sheet, dialog, or menu closes. Never strip focus outlines without providing Tori's `:focus-visible` ring in the same scope.

---

## 3. Automated Lint / AST Enforcement Blueprint

Encode deterministic Tori Design and anti-slop laws directly into Oxlint (`jsPlugins`), ESLint, or Stylelint so violations fail CI automatically:

| Rule ID | AST / CSS / Template Check | Enforcement Purpose |
| --- | --- | --- |
| `tori/surface-tokens` | Flag raw hexes (`#...`), non-neutral `rgb/hsl/oklch(...)` literals, `-(white\|black)(\/\|$)`, and default Tailwind palette classes (`-(slate\|zinc\|blue\|violet\|purple\|...)-\d{2,3}`) in components. | Enforce global CSS tokens and the semantic surface ladder across dark, daylight, and wallpaper modes. |
| `tori/layers` | Flag `z-index` values outside `-1..10` unless referencing `var(--z-*)` / `.layer-*`. | Eliminate arbitrary `z-50` / `z-[9999]` stacking wars. |
| `tori/focus-ring` | Flag `outline-none` / `outline: 0` unless paired with `:focus-visible` or `[data-focus-container]`, or centralize focus rings in global CSS. | Guarantee keyboard focus visibility on every interactive control. |
| `tori/motion` | Flag `transition: all` / `transition-all`, entering `ease-in`, and animated components missing `@media (prefers-reduced-motion: reduce)` handling. | Keep transitions compositor-clean, snappy on frame 1, and accessible. |
| `tori/fonts` | Flag component `font-family` declarations not referencing `var(--font-display)`, `var(--font-sans)`, `var(--font-mono)`, or `inherit`. | Enforce the two-voice typographic system. |
| `tori/no-dom-title` | Flag `title="..."` on intrinsic HTML elements (except `<iframe>`) and button primitives. | Replace broken native tooltips with `aria-label` + `<Tip>`. |
| `tori/icon-label` | Flag icon-only `<Button>` / `<button>` elements lacking `aria-label` or `aria-labelledby`. | Guarantee screen-reader names on compact icon controls. |
| `tori/no-arbitrary-grid` | Flag ad-hoc bracket spacing/sizing utilities (`mt-[13px]`, `py-[11px]`, `w-[31px]`). | Enforce the `4px` spatial rhythm scale and shared primitive sizes. |
| `tori/no-ui-emoji` | Flag pictographic emoji characters (`\p{Extended_Pictographic}`) inside navigation, button, badge, and heading templates. | Prevent vibecoded emoji chrome (`New ✨`, `🚀`) from entering production UI. |
| `tori/ui-vocabulary` | Flag banned hype words (*supercharge, seamless, revolutionize, AI-powered*) and leaked backend schema nouns in user-facing strings. | Enforce calm domain copy and Law 7 mental-model vocabulary. |
