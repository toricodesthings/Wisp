# Page Layout Flows, Universal Archetypes, Data Views & Skeletons

Every screen in Tori Design — from compact desktop stages and analytical dashboards to workspaces, landing heroes, and documentation — feels like **a composed, luminous room in the same atmospheric world**, choosing the spatial archetype that matches the user's real task.

---

## 1. Universal Outer Shell Rhythm & Width Tiers

In full-viewport applications, lock the outer shell to `height: 100dvh; overflow: hidden;` (on marketing and editorial pages, let the document grow naturally to its content height) and scroll only the inner `.fade-scroll-y` canvas (`min-h-0 flex-1 overflow-y-auto overscroll-contain`), clearing compact floating docks via `padding-bottom: calc(6.5rem + env(safe-area-inset-bottom))`.

Never stretch prose or list rows edge-to-edge across ultrawide monitors; pick an explicit width tier:

| Tier | Max Width | Horizontal Padding | Primary Uses |
| --- | --- | --- | --- |
| **`narrow`** | `42rem` (`672px`) | `16px–32px` | Command/composer home, settings, guided flows, focused single-column prose. |
| **`default`** | `48rem` (`768px`) | `16px–32px` | Sectioned lists, activity streams, changelogs, triage queues. |
| **`wide`** | `64rem` (`1024px`) | `24px–32px` | Analytical overviews, matrices, editorial chapters, two-column docs with sticky TOC. |
| **`full`** | `min(100%, 96rem)` (`1536px`) | `24px–32px` (or flush scroller) | Multi-column boards, dense telemetry dashboards, timelines, schedules. |

---

## 2. The Seven Universal Archetypes

### Archetype 1: Focal Command & Composer Surface
*Job: Capture a query, prompt, command, or creation with zero upfront friction.*
- **Flow:** Generous upper breathing room + subtle radial light → `.surface-composer` (`rounded-[28px]`, `narrow` tier) auto-focused or one tap away → live inline parsed chips → optional progressive-disclosure pills (`+ Filter`, `+ Target`, `Options`) → quiet recent/suggested list below confirming results in place.

### Archetype 2: Instrument Stage & Flanking Alcoves
*Job: Deliver live glanceable awareness and direct manipulation (clocks, timers, media, weather, device/system companions).*
- **Flow:** Central focal crest or readout (`48px–56px` poised `Outfit` figure, analog/radial dial, or sky arc) flanked symmetrically by `.alcove` tiles (`22px` squircles, `68px` dial/medallion slot + `30px` figure + `12px` sub-line, directional `10%–12%` `oklab` wash active only while live/running) → primary action row (`control` flankers + central `.lit` primary button) → bottom `Segmented` tool/page switcher or live media bar.
- **Restraint:** Stale/offline data dims gently (`opacity: 0.55–0.58`) beside a single calm status + `Try again` chip whose negative block margin prevents layout shift.

### Archetype 3: Sectioned Collection, Table & Spatial Board
*Job: Browse, compare, filter, and act on structured records.*
- **Header:** View switcher (`Segmented`), filter/sort triggers, primary CTA, and **at most one** `⋮` overflow menu; active filters sit in a slim removable chip bar directly underneath.
- **List & Table Discipline (`default` / `wide`):**
  - Collapsible section headers (chevron + sentence-case title + muted `tabular-nums` count).
  - **Distinct Table/List Row States:** Header row, resting row, active/in-use row, selected row (`--row-tint-up` / `--row-wash`), and `:focus-visible` keyboard row must each read clearly apart without neon borders. Right-align numeric columns (`tabular-nums`).
- **Spatial / Kanban Board (`full`):** Horizontally scrollable `28px` squircle columns on desktop; on compact touch, **never force 2D micro-scrolling** — show **one full-width active column** beneath a `LensScrub` column chooser with horizontal swipe paging (`SPRINGS.GLIDE`).

### Archetype 4: Analytical Dashboard, Telemetry & Charts
*Job: Make trends, comparisons, and system health legible in seconds without dashboard slop.*
- **Varied Grid Rhythm:** Never tile equal-width boxes each holding a mini-chart. Compose a clear hierarchy: e.g., `3–4` compact equal-height stat alcoves/cards in a top strip above **one** primary hero chart (`≥ 2/3` width, `280px–360px` tall) paired beside a narrower ranked list or table.
- **Stat Cards Are Figures, Not Mini-Dashboards:** Each stat card holds a sentence-case label, a poised `28px–32px` `Outfit` `tabular-nums` figure, and a baseline-anchored delta (`+12% vs last month`). **Ban decorative sparklines, fake tallies, and filler icons** inside stat cards (an authentic rendered object or radial dial is allowed *only* when it literally represents the counted entity, such as a payment card beside card spend or a radial gauge beside active capacity).
- **Chart Craft:**
  - Match form to data: **line/area curve** for trends over time (e.g., hourly sky temperature), **bars** for discrete comparisons, **stacked split ribbon or bar list** for share/laps, **progress arc/fuse** for single targets.
  - Sit charts on whisper-quiet hairlines with muted sentence-case labels (`Mon`, `Tue`, `160k` — never `MON`, `TUE`).
  - **One Accent per Chart:** Highlight the primary series, current period, or tracked threshold in `--accent-primary` (or a physically meaningful environmental ramp); keep historical comparisons and secondary series in quiet neutral steps. Use multiple hues **only** when distinct series genuinely require differentiation, and even then let one lead with zero neon bar glows.

### Archetype 5: Temporal Schedule, Timeline & Matrix
*Job: Map events or recurring states across time with direct manipulation.*
- **Size-Container Event Blocks:** Set `container-type: size` on timeline/calendar blocks and adapt purely via `@container` (`< 55px`: color marker only; `56px–95px`: 1-line title; `96px–149px`: title + tabular start time; `≥ 150px`: full time range, stacking to 2 lines when `≥ 40px` tall).
- **Phone Recomposition & Roving Matrices:** Replace cramped 7-column phone week grids with `Day` (date strip + vertical agenda) ↔ `Month` ↔ `Year`. Keep matrix/grid rows in a **stable sort order** (never re-sort dynamically on toggle!) with a single roving `tabindex` stop (`Arrow` keys navigate cells, `Space` toggles) and non-punitive framing.

### Archetype 6: Guided Flow & Multi-Step Wizard
*Job: Lead a user through setup, checkout, or periodic review one calm decision at a time.*
- **Flow (`narrow`):** Atmospheric intro card → quiet step progress indicator → single-question canvas with directional slide/fade transitions → contextual `.layer-floating-bar` batch bar when multi-selecting → calm completion summary with one `.lit` action forward.

### Archetype 7: Editorial Landing, Scene Heroes & Documentation
*Job: Tell a product's story with unmistakable identity, or present long-form docs with effortless clarity.*
- **Hero Composition (Three Valid Structures — Never Generic Centered Slop):**
  1. **World Scene Hero (Strongest):** One full-bleed painted/rendered horizon scene from the product's world fills the viewport; the subject anchors one side while the headline, subhead (`≤ 36rem`), and actions sit on **calm open sky/space** at optical upper-center, with the **real product preview** rising from the bottom edge to invite scrolling.
  2. **Asymmetric Split Hero:** Copy block vertically centered against **one solid product visual** given `≥ 50%` width (shorten tall visuals rather than pushing copy down; avoid scattered floating micro-cards).
  3. **Product-Stage Hero:** Short centered headline + actions above a wide, interactive or code-built product stage. *(Reserve visual-free centered stacks strictly for brief announcements.)*
- **Hero & Nav Restraint:** Quiet top nav (logo + links + quiet `Log in` text link + **one** button; collapses to one menu button on mobile). Inside the hero: **one** primary `.accent-fill` CTA and **at most one** secondary button — zero pill badges (`✨ Introducing 2.0`) above the `<h1>` and zero avatar/star clutter stacked under the buttons. Compose `100dvh` with no dead empty band.
- **Mobile Hero Simplification:** Stack in reading order (visual after actions) and **simplify** dense product previews (fewer rows/columns, no text `< 11px`) instead of scaling a desktop UI down into illegible micro-text.
- **Narrative Chapters & Structured Docs:** Apply `content-visibility: auto` + `contain-intrinsic-size` to below-the-fold chapters. On documentation, changelog, and legal pages (`wide` tier), render an atmospheric masthead (`Updated <Date> · <N> min read`), desktop sticky `tabular-nums` TOC (`01`, `02`; mobile `<details>` drawer), and an `"In short"` `.surface-card` summary before detailed sections.

---

## 3. Instant Navigation & Geometry-Matched Skeletons

1. **Switch routes on frame 1** with intent prefetching (`hover` / `pointerdown`) — never block navigation on network fetches.
2. **Never flash blank or `EmptyState` while loading.** Render a view-matched `Skeleton` inside the real shell header matching exact squircle radii, alcove/card heights, and column widths with a calm `2s` translucent shimmer so hydration produces **zero Cumulative Layout Shift (CLS)**.
