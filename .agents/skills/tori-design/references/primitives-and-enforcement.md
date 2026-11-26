# UI Primitives, Accessibility Floor & Lint Enforcement

Every interactive control in Tori Design is built once as a shared primitive and reused everywhere. Feature code configures **size, layout, and content** — never ad-hoc backgrounds, borders, shadows, or focus rings.

---

## 1. Core Primitive Specifications

### A. Buttons (`Button` & Editorial `ButtonLink`)
- **Typography & Base:** `inline-flex items-center justify-center gap-2 font-display font-semibold cursor-pointer select-none press` + visible `:focus-visible` ring (`2px` `--accent-primary` at `50%` alpha).
- **Sizes (Touch-Safe Floor):**
  - `sm`: `min-h-11` (`44px` on touch; may step to `36px` only on fine-pointer desktop toolbars), `px-3.5`, `rounded-lg` (`8px`), `text-sm`.
  - `md`: `min-h-11` (`44px`), `px-5`, `rounded-xl` (`12px`), `text-sm` / `15px`.
  - `lg`: `min-h-12` (`48px`), `px-8`, `rounded-2xl` (`16px`), `text-base`, `--press-scale: 1.025`.
  - `icon`: `size-11` (`44×44px`), `rounded-xl` on desktop (`9999px` frosted glass circle automatically on `< 768px` headers).
- **Variants:**
  - `primary`: `.accent-fill` (`--primary-foreground` ink, `oklab` top-lit gradient, specular inset, tinted shadow).
  - `secondary`: `.surface-control` + `border border-(--border-light)` + hover brightening.
  - `ghost` / `quiet`: Transparent fill, `--ink-soft` → `--ink-primary` + subtle `6%–8%` ink wash on hover (editorial quiet links grow a `1px` centered gradient underline via `scale: 0 1 -> 1 1`).
  - `danger`: `--feedback-error` tint (`10%–15%` background, `--feedback-error` text/border; solid `--feedback-error` fill only on final destructive confirmation button).

### B. Segmented Control (`SegmentedControl`)
- Outer track: `.surface-control` or `border border-(--border-subtle)` container (`rounded-2xl`, `p-1`), `role="radiogroup"`.
- Active indicator: Floating `.glass-edge` pill driven by `LensScrub` (`color-mix(in srgb, var(--segment-tone, var(--accent-primary)) 18%, transparent)`), supporting both click selection and touch horizontal scrubbing.

### C. Floating Menus & The `⋮` Page Options Grammar
`DropdownMenu`, `ContextMenu`, `Select`, and `Popover` share `.surface-floating .layer-floating-ui .glass-edge .morph-surface` (`rounded-xl`, `p-1`, `min-w-[200px]`, `8px` viewport collision padding):
- **Menu Row (`MENU_ITEM`):** `flex items-center gap-2 px-3 py-2.5 text-[15px] rounded-lg cursor-pointer outline-none` + `8%` `--ink-primary` neutral hover/highlight wash. **Rule:** `MENU_ITEM` owns the `gap-2` (`8px`) icon–label spacing; callers never add `mr-2` or extra gaps on icons (`16px`, `shrink-0`).
- **One `⋮` (`EllipsisVertical`) per page header maximum.** Inside every `⋮` options menu, enforce one universal grammar:
  1. **Group labels (`MENU_LABEL`):** `11px` uppercase `tracking-[0.12em]` `--ink-muted`, `px-3 pt-2.5 pb-1`, **no icon** (so it never reads as a clickable item).
  2. **View mode:** Full-width `SegmentedControl` embedded inside `px-2 pb-1.5`.
  3. **Sort order:** Checkmark radio rows (`CheckItem`).
  4. **Visibility toggles:** Inline `SwitchItem` rows (`pointer-events-none h-6 w-11` switch on the right) — never nested bordered sub-cards inside a menu.
  5. **Destructive item:** Separated by `1px` `bg-(--border-subtle) my-1` divider at the bottom, styled in soft coral/red (`text-(--feedback-error) hover:bg-(--feedback-error)/10`).

### D. Dialogs vs AlertDialogs
- Share `.surface-dialog .layer-system-dialog` (`rounded-[28px]`, `p-6`, `gap-4`) over a `bg-black/55` fade scrim (`200ms` in / `150ms` out).
- **Desktop (`sm+`):** Centered (`max-w-lg`), `zoom-in-[0.96] + fade-in`.
- **Touch Phone:** `Dialog` docks to the bottom edge (`rounded-t-[28px] rounded-b-none`, `280ms cubic-bezier(0.32, 0.72, 0, 1)` slide-up, draggable to dismiss); `AlertDialog` stays an inset floating bottom card (`inset-x-4 bottom-[max(1rem,env(safe-area-inset-bottom))]`) so high-consequence confirmations feel distinct from routine sheets.
- **No duplicate Cancel controls:** If a mobile sheet dialog renders a `DialogFooter` containing its own `Cancel` button, automatically hide the top-right corner `X` (`[data-dialog-sheet]:has([data-dialog-footer]) > [data-dialog-x] { display: none; }`).

### E. Unified Composer & Focus Containers (`[data-focus-container]`)
- Build creation UI once as a shared `Composer` rather than duplicating ad-hoc forms across pages.
- Mark composite input wrappers (search fields, chat boxes, task composers) with `data-focus-container`: suppress the inner `<input>`/`:focus-visible` ring (`[data-focus-container] input:focus-visible { box-shadow: none; }`) and illuminate the **outer container** via `:focus-within` (`1px` accent rim + `4px` `10%` accent halo).
- Auto-focus primary inputs on open inside `requestAnimationFrame` with `{ preventScroll: true }`.

### F. Toasts & The "Where Did It Go?" Rule
- **Do not toast** when an action's result is already visible right where the user clicked (e.g., checking a box in place, editing a title inline).
- **Do toast** when:
  1. An action **fails** (`toastError` — human explanation + retry/recovery).
  2. An item **leaves the current view** (moved to another list, archived, trashed, scheduled to another week): **name the item**, **state where it went**, and attach a **`7000ms` `Undo` pill** (`toastUndo`).
  3. An invisible background side-effect completes (copied to clipboard, export downloaded, email sent, app update ready).
- **Toast Visual Anatomy:** `.cadence-toast` / `.tori-toast` (`rounded-[20px]` desktop / `16px` mobile, `blur(18px)`, subtle radial top-left accent wash, `Outfit` `0.9rem` title, `38ch` soft description, capsule action buttons, and a `2px` bottom linear progress bar that **pauses** when hovered, expanded, focused, or swiped!).

### G. Tooltips (`<Tip>`) & Consistent Semantic Iconography
- **Never use native HTML `title="..."` tooltips** (they are delayed, unstyled, inaccessible to keyboard/screen-readers in many browsers, and broken on mobile).
- Wrap icon-only controls in `<Tip>` + explicit `aria-label`:
  - `125ms–150ms` `scale(0.96 -> 1)` entrance from `--transform-origin`.
  - **Skip delay & skip animation** (`transition-duration: 0ms`) when moving immediately from an already-open tooltip to a neighboring control.
  - Set `pointer-events: none` on tooltip popper wrappers so fading tooltips never intercept clicks.
  - Suppress hover-triggered tooltips on `isTouchFirst()` devices, and **never make a tooltip the sole explanation of a touch control**.
- **One Meaning = One Icon:** Maintain a strict project-wide icon table (using a clean `1.75–2px` stroke set such as Lucide) so an icon never means two different things on two screens (e.g., `EllipsisVertical` = page options, `SlidersHorizontal` = details/inspector, `Trash2` = trash, `Sparkles` = AI assistant, `Repeat` = repeating item vs `Flame` = routine).

---

## 2. Non-Negotiable Accessibility Floor

1. **Hit Targets `≥ 44×44px`:** Every button, icon trigger, checkbox label, dock tab, and footer link must provide at least a `44×44px` (`2.75rem`) tappable area (`.touch-target`), using invisible padding or negative margins (`margin-inline: -0.75rem; padding-inline: 0.75rem`) when visual compactness is needed.
2. **Semantic Elements & Keyboard Operation:** Real `<button type="button">` for actions, real `<a href="...">` for navigation (working before JS hydration on static/SSR pages!), labelled `<input>`s, and `cursor: pointer` on every enabled interactive element (`cursor: not-allowed` when `:disabled`).
3. **Focus Restoration:** Closing any modal, sheet, popover, or side panel must restore focus cleanly (`focus({ preventScroll: true })`) to its triggering element — or to the nearest logical neighbor if the trigger was deleted/moved.
4. **Visible `:focus-visible` Everywhere:** `outline-none` is a hard error unless paired in the exact same element/container with a visible `:focus-visible` ring (`0 0 0 2px color-mix(in srgb, var(--accent-primary) 50%, transparent)`).

---

## 3. Automated Lint / AST Enforcement Blueprint

Rules written only in docs eventually drift. In any TypeScript/JavaScript/Svelte/Vue codebase adopting Tori Design, enforce these **five static-analysis rules** (via Oxlint `jsPlugins`, ESLint custom rules, or Stylelint):

| Rule ID | AST / Selector Check | Error Message Guidance |
| --- | --- | --- |
| `tori/surface-tokens` | Flag class strings matching `/^(bg\|from\|to\|via\|border\|ring)-(white\|black)(\/\|$)/`, default Tailwind palette utilities (`-(slate\|gray\|zinc\|neutral\|blue\|red\|... )-\d{2,3}`), or arbitrary color literals (`-[#...]`, `-[rgb...]`). | Use the semantic surface ladder (`surface-shell`, `surface-card`, `surface-item`, `surface-row`, `surface-control`, `surface-dialog`, `surface-floating`) or a CSS token in `backbone.css`. |
| `tori/no-raw-z-index` | Flag class strings matching `/^-?z-(?!0$\|10$)(\d+\|\[)/`. | Use a named `.layer-*` utility (`backbone.css`); only `z-0` and `z-10` are permitted for local stacking inside one component. |
| `tori/focus-visible` | Flag any class context containing `outline-none` that lacks a `focus:`, `focus-visible:`, `focus-within:`, or `data-[highlighted]:` replacement. | `outline-none` removes keyboard focus visibility — pair it with a `focus-visible:` ring or `[data-focus-container]` in the same class list. |
| `tori/no-dom-title` | Flag `title="..."` attributes on lowercase intrinsic HTML elements except `<iframe>`. | Use the accessible `<Tip>` primitive + `aria-label` instead of native browser `title` attributes. |
| `tori/ui-vocabulary` | Scan user-facing JSX/template text, `label`, `placeholder`, `aria-label`, `description`, and `toast*()` arguments for banned internal schema words. | Speak the user's mental-model glossary (Law 7), never internal database/ORM nouns. |
