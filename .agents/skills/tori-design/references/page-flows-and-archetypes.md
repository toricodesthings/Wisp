# Page Layout Flows, Archetypes & Skeletons

Every page in a Tori Design application — from daily workspaces and kanban boards to settings, 404s, and legal docs — must feel like **an evocative, luminous room inside the same painterly fantasy sanctuary**, never a drab corporate utility screen. Pages share a predictable outer spatial rhythm while choosing one of **seven canonical page flow archetypes** suited to the user's task.

---

## 1. Universal Outer Page Rhythm

```
┌───────────────────────────────────────────────────────────────────────────┐
│ [Sidebar / Rail] │ [PageHeader (4.5rem) / PhonePageHeader] │ [Right Rail] │
│  (Desktop only)  ├─────────────────────────────────────────┤  (Optional   │
│                  │ [Optional Filter / Context Band]        │   resizable  │
│                  ├─────────────────────────────────────────┤   320–420px  │
│                  │                                         │   inspector) │
│                  │   Scroll-Masked Main Canvas             │              │
│                  │   (.fade-scroll-y, min-h-0 flex-1)      │              │
│                  │   └── Centered Width-Tier Container     │              │
│                  │                                         │              │
└──────────────────┴─────────────────────────────────────────┴──────────────┘
                     [Floating Bottom Dock + Orb on Compact]
```

### Container Max-Width Tiers
Never let text or list rows stretch edge-to-edge across ultrawide monitors. Every page explicitly picks one width tier for its inner `mx-auto w-full` wrapper:

| Tier | Max Width | Horizontal Padding | Ideal Archetypes |
| --- | --- | --- | --- |
| **`narrow`** | `42rem` (`672px` / `max-w-2xl`) | `px-4 sm:px-6 lg:px-8` | Focused "Today/Now" list, zero-friction capture, settings, guided wizard, single-column prose. |
| **`default`** | `48rem` (`768px` / `max-w-3xl`) | `px-4 sm:px-6 lg:px-8` | Standard grouped collections, activity feeds, changelog, inbox triage. |
| **`wide`** | `64rem` (`1024px` / `max-w-5xl`) | `px-4 sm:px-6 lg:px-8` | Multi-column overviews, habit/consistency matrices, editorial feature chapters, legal docs with sticky TOC. |
| **`full`** | `min(100%, 96rem)` (`1536px`) | `px-4 sm:px-6 lg:px-8` (or flush horizontal scroller) | Kanban boards, multi-day schedule/calendar grids, data timelines. |

### Scroll Container Contract
- The outer app shell locks to `height: 100dvh; overflow: hidden;`.
- Only the inner page canvas (`min-h-0 flex-1 overflow-y-auto overscroll-contain`) scrolls, wearing `.fade-scroll-y` (`2rem` scroll-timeline top/bottom alpha mask) so scrolling content dissolves softly beneath the translucent `surface-shell` header rather than clipping against a hard `1px` line.
- On compact screens, add bottom clearance (`padding-bottom: calc(6.5rem + env(safe-area-inset-bottom))`) so the final list item scrolls cleanly above the floating dock and creation orb.

---

## 2. The Seven Canonical Page Archetypes

### Archetype 1: Zero-Friction Capture / Command Home
*Job: Get a thought, prompt, or record out of the user's head with zero forced classification.*
- **Top-to-Bottom Flow:** Generous upper breathing room + subtle ambient radial glow (`.capture-sky`) → Hero `.surface-composer` (`rounded-[28px]`, `narrow` width) auto-focused or one tap away → Live inline token chips reflecting parsed dates/tags/categories as the user types → Progressive disclosure pill row (`+ When`, `+ List`, `More`) → Quiet, collapsible recent-items stream underneath so the user sees safe confirmation ("it landed here") without clutter.
- **Mobile Flow:** Identical single-column calm, or triggered from anywhere via the bottom-right `.accent-fill` orb opening a `fit`-height bottom sheet pinned directly above the keyboard.

### Archetype 2: Calm Daily Focus ("Now" Surface)
*Job: Show only what matters right now without future backlog anxiety or analytics widgets.*
- **Top-to-Bottom Flow:** `PageHeader` with calm date/count subtitle → Optional compact pinned/today band (`RoutineTodayBand`) → Flat or softly sectioned stack of `rounded-[26px]` `.surface-row` cards (`px-4 py-3` to `px-5 py-4`, `gap-2` to `gap-3`) → Contextual `EmptyState` framed as peaceful completion, never "0 results."
- **Visual Restraint:** No charts, completion gauges, or multi-column widgets. Routine metadata stays muted; only urgent/current exceptions carry an accent wash (`--row-wash`) or glow bar.

### Archetype 3: Multi-Mode Collection (Sectioned List ↔ Kanban Board)
*Job: Organize structured work across sections, statuses, or workflows.*
- **Header Controls:** Desktop puts view switcher (`SegmentedControl`: List | Board), Sort/Filter triggers, `+` button, and **one** `⋮` page menu on the right of `PageHeader`. If filters are active, render a slim `ActiveFilterBar` chip strip directly below the header with a one-click `Clear`.
- **List Mode (`default` width):** Collapsible section headers (chevron + section title + quiet `tabular-nums` count) → `.surface-row` items → quiet inline `+ Add item` trigger at the foot of each section.
- **Board Mode (`full` width):**
  - **Desktop:** Horizontally scrollable canvas (`overflow-x-auto`, grab-to-pan drag scroll) of `rounded-[28px]` `.surface-card` columns (`min-w-[min(clamp(24rem,30vw,30rem),78vw)]`), each with its own vertical scroll region and collapsible rail state (`CollapsedRail`) for low-interest columns.
  - **Phone / Compact Recomposition:** Never force users to scroll a tiny 2D grid on a phone! Collapse the board into **one full-width active column** under a top lens-scrubbed `SegmentedControl` / `ChipScroller` column chooser, allowing horizontal finger swipes (`useColumnSwipe` + `SPRINGS.GLIDE`) across the column body to page smoothly between adjacent columns!
- **Selection & Detail:** Clicking an item opens the right `DetailSidePanel` in-place (preserving list scroll and selection highlight `[--row-tint:var(--row-tint-up)]`) or a `UtilitySheet` on touch compact.

### Archetype 4: Temporal / Calendar Grid (Day · Week · Month · Year)
*Job: Place intentions into real time with direct manipulation.*
- **Desktop Flow:** Period navigation (`‹ Today ›` in header on `wide`, docked bottom-right as a floating `PeriodDock` on `laptop` to save header width) + `Day | Week | Month | Year` `SegmentedControl` → All-day multi-day lane (`AllDayWeekLane`) → Timed vertical grid (`TimedCalendarColumn`) opening at a sensible morning start hour (`07:00`) with a glowing live current-time line (`.cadence-now-line-sheen`) and subtle `.calendar-today-column` vertical wash.
- **CSS Size-Container Chips (`.cal-chip`):** Calendar blocks set `container-type: size` and adapt purely via `@container` rules — zero JS resize observers:
  - `< 55px` wide: color/accent block only (hide text/icons to prevent clipped gibberish).
  - `56px–95px` wide: 1-line clamped title only.
  - `96px–149px` wide: title + start time (`tabular-nums`).
  - `≥ 150px` wide: title + full time range; `≥ 40px` tall switches from horizontal row to 2-line stacked column!
- **Phone Recomposition:** Omit cramped 7-column Week grids on phones! Zoom cleanly across **`Day ↔ Month ↔ Year`**: `Day` pairs a horizontal `DayStrip` date scrubber above a vertical `DayAgenda` where rows support directional swipe actions (swipe right = complete; swipe left = quick reschedule tray). Dragging horizontally on the calendar body (`usePeriodSwipe`) steps periods along the exact same codepath as header arrows.

### Archetype 5: Consistency Matrix / Habit Grid
*Job: Track recurring rhythms across days without streak-shaming.*
- **Layout Flow:** Stable user-chosen sort order (**never** re-sort rows dynamically when a cell is checked off, or the row jumps away from the user's cursor!) → `Week` row strip or `Month` dot/cell matrix → Keyboard-accessible via a **single roving `tabindex` stop** (`Arrow` keys move cell-to-cell, `Space` toggles, `E` opens inspector).
- **Framing:** Show completed counts (`12 check-ins`), never punitive ratios (`12/30 — 18 missed`).

### Archetype 6: Guided Multi-Step Ritual / Wizard
*Job: Walk an overloaded user through a periodic review, onboarding, or complex setup one calm question at a time.*
- **Layout Flow (`narrow` width):** Atmospheric intro card → Step progress indicator → Single-purpose step canvas transitioning directionally via `slideVariants` (`x: ±distance`, subtle `scale: 1 ∓ 0.05` depth step, `opacity`) → Floating `BatchBar` (`layer-floating-bar`) when multiple rows are ticked → Quiet summary/completion state with a single primary button back to work.

### Archetype 7: Editorial Storytelling & Structured Document Pages
*Job: Communicate product narrative, changelogs, docs, or legal agreements with atmospheric craft.*
- **Storytelling Landing Flow:**
  1. `100dvh` immersive `Hero` (held cleanly at frame 1 until hydration/idle, skipped on return visits without snap).
  2. Narrative `Journey` chapters (`.jsec`, `max-w-6xl`, generous `clamp()` vertical rhythm, `content-visibility: auto` + `contain-intrinsic-size` offscreen optimization, seasonal `[data-season]` accent shifts, framed media panels with AV1/H.264/WebP poster fallbacks that pause when offscreen or under `prefers-reduced-motion`).
  3. Symmetrical `Finale` horizon + primary lit-lantern CTA + atmospheric `SiteFooter` (`0.75rem` uppercase `0.2em` column headers, `44px`-tall padded link targets).
- **Document / Legal / Changelog Flow (`wide` container):**
  1. Atmospheric Masthead (eyebrow, large `Outfit` title, plain-language lede, `Updated <Date> · <N> min read`).
  2. Two-column body on desktop (`sticky` left TOC with zero-padded `tabular-nums` `01`, `02` indices; collapsible `<details>` TOC drawer on mobile).
  3. Featured **"In short"** `.surface-card` summary panel at the top of the prose before numbered clauses, responsive scroll-wrapped tables, and clear callout blocks.

---

## 3. Instant Navigation & Geometry-Matched Skeletons

Waiting on network waterfalls before switching routes makes a web app feel broken compared to native software.

1. **Navigate on frame 1:** Clicking a primary nav link switches the route **immediately** while data and lazy code chunks stream in asynchronously. Add intent prefetching (`prefetch="intent"` / hover/pointerdown preload) on primary navigation links.
2. **Never flash blank or `EmptyState` while loading:** Rendering `null` causes a jarring blink; rendering `EmptyState` before data arrives lies to the user.
3. **View-Matched Layout Skeletons:** Every primary view mode (`list`, `board`, `day`, `week`, `month`, `detail-panel`, `chat-thread`) provides a matching `Skeleton` that renders inside the **real** `PageHeader` / shell frame with exact matching card radii (`rounded-[26px]`, `rounded-[28px]`), column widths, and row heights using a subtle `2s ease-out` translucent shimmer — guaranteeing **zero Cumulative Layout Shift (CLS)** when real records hydrate in.
