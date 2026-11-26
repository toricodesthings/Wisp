# Typography, Font Pairing & Microcopy Discipline

Tori Design achieves warmth and razor-sharp UI legibility simultaneously by pairing **two variable geometric-humanist typefaces** with strict optical sizing, inverse tracking/leading curves, and ruthless copy economy.

---

## 1. The Two-Voice Font Pairing

```css
--font-display: "Outfit Variable", "Outfit", system-ui, -apple-system, sans-serif;
--font-sans: "Sora Variable", "Sora", system-ui, -apple-system, sans-serif;
--font-mono: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
```

### When to Use Each Face
- **`Outfit Variable` (`--font-display`):** Geometric warmth with friendly circular bowls. Use exclusively for:
  - Page titles (`<h1>`), sheet/dialog headings (`<h2>`), and toast titles
  - **Primary & CTA buttons** (`font-display font-semibold` gives buttons unmistakable presence without shouting in uppercase)
  - Large numerical figures, calendar date headers, mastheads, and long-form/note headings (`h1`–`h6`)
- **`Sora Variable` (`--font-sans`):** Wide apertures and crisp low-x-height clarity at small sizes. Set on `html` as the default font for:
  - All task/list row titles, card bodies, menu items, form inputs, and badges
  - Metadata, timestamps, settings descriptions, and long-form body prose
- **Font Loading Hygiene:**
  - Preload both Latin variable `.woff2` files in `<head>` (`<link rel="preload" as="font" type="font/woff2" crossorigin="anonymous">`) so first paint never flashes fallback metrics.
  - Enable `font-optical-sizing: auto` and `-webkit-font-smoothing: antialiased` on `html`.
  - If a project is strictly forbidden from shipping web fonts (~45 KB total), fall back cleanly to `system-ui, -apple-system, BlinkMacSystemFont, sans-serif` while preserving every size, weight, tracking, and leading rule below.

---

## 2. The Optical & Odd-Pixel Type Ladder

Standard Tailwind jumps from `12px` (`text-xs`) to `14px` (`text-sm`) to `16px` (`text-base`). Tori Design intentionally uses **intermediate optical steps** (`10.5px`, `13px`, `15px`, `17px`, `22px`) tuned to human reading distance and pointer modality:

| Role | Size | Face & Weight | Leading & Tracking | Notes & Hidden Rules |
| --- | --- | --- | --- | --- |
| **Micro Category / Menu Label** | `10.5px` – `11px` | `sans`, `500–600`, `uppercase` | `leading-none` (`1`), `tracking-[0.12em]` to `0.22em` | `0.12em` in menus (`MENU_LABEL`), `0.18em` in `PageNameLabel`, `0.20em–0.22em` in sheet/footer eyebrows. **Never pair with an icon** so it never looks clickable. |
| **Counters, Badges & Pill Actions** | `11.5px` – `12.5px` | `sans`, `600` (`tabular-nums` for numbers) | `leading-tight` (`1.25`), `tracking-[0.01em]` | Always apply `font-variant-numeric: tabular-nums` to times, counts, durations, and TOC numbers (`01`, `02`) so columns never jitter. |
| **Header Inline Metadata & Banners** | `13px` (`0.8125rem`) | `sans`, `400–500` | `leading-snug` (`1.35`), `0` | Separated from desktop `<h1>` by an `aria-hidden` muted middle dot (`·`). Also the base size of compact density controls (`13.5px`). |
| **Toast / Helper Description** | `12.3px` – `14px` (`0.77rem–0.875rem`) | `sans`, `400` | `leading-[1.45]` | Constrain toast descriptions to `max-width: 38ch` (2-line clamp on `< 768px`) for instant scannability. |
| **Signature UI Row / Card / Menu Item** | **`15px`** | `sans`, `400–500` | `leading-[1.35–1.45]`, `0` | **The Tori sweet spot:** `14px` feels cramped for primary content; `16px` wastes vertical rhythm. Use `15px` for list rows, card titles, `MENU_ROW`, and inline notes. |
| **Mobile Form Input Floor** | **`max(1rem, 16px)`** | `sans`, `400` | `1.4` | **Mandatory on `< 768px` / coarse sheets** (`input`, `select`, `textarea`): anything under `16px` triggers jarring iOS Safari viewport auto-zoom on focus! |
| **Long-Form Prose / Rich Notes** | `17px` (touch) → **`18px`** (desktop pointer) | `sans`, `400` (`strong` at **`650`**, not `700`) | `leading-[1.70]` → `1.72` | Upgrade to `18px / 1.72` at `@media (pointer: fine) and (min-width: 768px)`. Chat/panel prose steps down to `14px / 1.6`. |
| **Toast Title** | `14.4px` (`0.9rem`) | `display`, `600` | `leading-[1.1]`, `-0.015em` | Tight negative tracking gives small `Outfit` titles crisp authority. |
| **Dialog Heading** | `18px` (`1.125rem`) | `display`, `600` | `leading-tight`, `tracking-tight` (`-0.02em`) | Centered on mobile sheets, left-aligned on `sm+` desktop dialogs. |
| **Desktop Page & Sheet Header** | **`20px`** (`1.25rem`) | `display`, `600` | `leading-tight`, `tracking-tight` | Used in `PageHeader` (`4.5rem` bar) and `UtilitySheet` centered header. |
| **Phone Page Header** | **`22px`** | `display`, `600` | `leading-tight`, `tracking-tight` | Phone top-level titles step **up** (`22px` vs desktop `20px`) for Apple-style thumb-screen wayfinding clarity. |
| **Editorial / Marketing Display** | `clamp(2rem, 5vw, 4.25rem)` | `display`, `600–700` | `leading-[1.04–1.12]`, `-0.025em` to `-0.035em` | Scale smoothly with `clamp()`; never leave positive or zero letter-spacing on `> 32px` headings. |

---

## 3. Optical Typography Rules

1. **Inverse Tracking & Leading Curve:**
   - As font size **grows** (`≥ 20px`), tighten `letter-spacing` (`-0.015em` to `-0.035em`) and tighten `line-height` (`1.05` to `1.25`).
   - At UI/body sizes (`13px–18px`), keep `letter-spacing: 0` and comfortable `line-height` (`1.4` to `1.72`).
   - At micro sizes (`≤ 11px` uppercase), widen `letter-spacing` (`0.12em` to `0.22em`) so glyphs never clump on low-DPI screens.
2. **Semi-Bold Prose Emphasis (`font-weight: 650`):** Inside variable-font prose (`.note-content strong`), `650` reads cleaner and less bloopy on dark backgrounds than heavy `700` bold, especially in dark mode where light text halates slightly.
3. **Truncation Safety:** Every flex child holding dynamic user text must pair `truncate` with a `min-w-0` parent wrapper (`.text-truncate-safe`), otherwise long titles blow out flex/grid columns and push trailing action buttons off-screen.
4. **Muted Contrast Floor (`/90` Rule):** Never fade `--ink-muted` below `0.9` opacity (`--alpha-muted-min: 0.9`) for body/metadata text (`0.7` allowed only for large decorative display text). Use the dedicated `--ink-soft` and `--ink-muted` tokens instead of stacking arbitrary `opacity-50` / `text-white/40` classes.
5. **Prose Rhythm & Links:**
   - Space sibling blocks via lobotomized owl (`> * + * { margin-top: 0.85em }`), headings at `margin-top: 1.5em; scroll-margin-top: 5rem;` (`:first-child { margin-top: 0 }`).
   - Style inline prose links with `color: var(--accent-primary); text-decoration: underline; text-underline-offset: 3px; text-decoration-thickness: 1px;` and `caret-color: var(--accent-primary)`.

---

## 4. Information Density Mode (`[data-density="compact"]`)

Power users on desktop often want higher row density without losing the sanctuary aesthetic. Implement compact density purely in CSS via `[data-density="compact"]` on `<html>`:

- Root `font-size` shifts to `14px` (causing all `rem`-based spacing, headers, and gaps to tighten proportionally!).
- Sidebar width narrows (`224px` → `200px`), nav item padding tightens (`0.375rem 0.625rem`), nav icons step from `18px` → `16px`.
- Standalone card/row text shifts `15px` → `14px` (`line-height: 1.35`), card padding tightens (`0.625rem 0.875rem`), and large radii step down proportionally (`26px/28px` → `18px` / `1.125rem`) so tighter padding retains concentric corner harmony.
- **Never** shrink touch targets below `44×44px` on `pointer: coarse` devices even when compact density is set.

---

## 5. Microcopy & Hierarchy Discipline

Every word on screen taxes working memory. Enforce these copy rules during both design and code review:

1. **Kill redundant eyebrows and kickers:** Never write a small uppercase label above a heading that merely rephrases the heading, its icon, or the active sidebar item (e.g., delete `SETTINGS` above `Appearance`, delete `TASKS` above `Today`). Reserve `PageNameLabel` strictly for hierarchical drill-downs where context would otherwise be lost (e.g., section name above a sub-view title on phone).
2. **Empty states are structured, never loose italic text:** Never drop `<p class="italic text-muted">No items found.</p>` into a list. Render a centered `EmptyState` component (`48×48px` or `64×64px` squircle icon tile in `--ground-surface`, calm plain-language title, single sentence of relief/guidance, and an optional soft-accent action pill `bg-accent-primary/10 text-accent-primary`).
3. **Human error messages:** Never render raw `error.message`, HTTP status codes (`500 Internal Server Error`), or backend validation keys to the user. Format errors as `"Couldn't <verb> <noun>"` (e.g., `"Couldn't save changes — check your connection and try again"`).
4. **Specific labels over generic chrome:** Name buttons and nav items for their concrete outcome (`Move to Trash`, `Keep Basic`, `Schedule`, `Browse`), never vague placeholders (`Submit`, `OK`, `Manage`, `Misc`).
5. **Reading-time courtesy on long documents:** On legal, changelog, or documentation pages, display `Last updated <Date> · <N> min read` (computed at `220 WPM`) in the masthead alongside an *"In short"* plain-English summary card before the numbered clauses.
