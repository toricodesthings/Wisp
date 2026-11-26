---
name: tori-design
description: >-
  Framework-agnostic, CSS-backed design system, philosophy, layout architecture, motion physics, and UI engineering ruleset ("Tori Design"). Expresses a prestige, cinematic anime-inspired fantasy atmosphere (without cheapness), unapologetic beauty, fiercely anti-SaaS / anti-corporate identity, and cutting-edge web craft. Activate when designing, building, styling, animating, refactoring, or reviewing any web or hybrid frontend application (React, SvelteKit, Vue/Nuxt, Solid, Astro, Web Components, Tauri/Electron/PWA) — covering atmospheric tokens, refractive glass and lit materials, Outfit + Sora typography, spring/compositor motion, Apple-like desktop-to-mobile shell recomposition, bottom sheets, lens-scrubbed navigation, page layout flows, and UI lint gates. Do not apply to targets that cannot be styled or animated with CSS (terminal TUIs, native non-WebView toolkits, pure Canvas/WebGL engines).
---

# Tori Design

Tori Design is a complete, framework-agnostic, application-agnostic interface philosophy and CSS engineering system. It fuses **cinematic, anime-inspired fantasy atmosphere and unapologetic beauty** with **Apple-grade spatial clarity, cutting-edge web physics, and neurodivergent-first cognitive ergonomics**.

Opening an application built with Tori Design should feel like **stepping onto a quiet, lantern-lit terrace overlooking a painterly fantasy horizon** — wondrous, luminous, alive, and deeply calming.

> **The Tone Mandate (Non-Negotiable):**
> - **Cinematic Fantasy — Without the Cheapness:** Channel the painterly light, atmospheric skies, seasonal color grading, and quiet awe (*ma*) of prestige Japanese animation — never tacky RPG chrome, gaudy neon-gamer RGB, cluttered mascots, or mobile-gacha noise.
> - **Unapologetic Beauty:** Beauty is a primary engineering requirement, not optional polish. Every backdrop, rim light, glow, and transition must inspire quiet wonder.
> - **Fiercely Anti-SaaS & Anti-Corporate:** Sterile `#fff`/`#09090b` slabs, `1px` admin-panel cages, corporate blue buttons, and lifeless template clones are the **antithesis** of Tori Design. If a screen looks like an enterprise CRM or generic Tailwind starter, it has failed.
> - **Cutting-Edge, Never Stagnant or Boring:** Push modern CSS and interaction physics (`superellipse` squircles, `oklab` lit fills, XOR-masked glass rims, `linear()` springs, scroll-driven masks, trigger-morphing `clip-path` menus, magnetic lens scrubbing). Safe, dull, dated UI is rejected.

---

## 1. Compatibility Contract & Framework Mapping

**Backbone requirement:** Tori Design is built on modern CSS (`Custom Properties`, `color-mix(in srgb / oklab, ...)`, `backdrop-filter`, `mask-composite: exclude`, `clip-path`, `@supports`, `@media (pointer: fine | coarse)`, `@container`, `linear()` springs, and scroll-driven animations). It applies to **any** CSS-capable web or hybrid shell and is **not applicable** to environments without a CSS styling/animation engine.

| Concept in Tori Design | React / Next / RR | Svelte 5 / SvelteKit | Vue 3 / Nuxt | Vanilla / Astro / WC |
| --- | --- | --- | --- | --- |
| **Design tokens & surfaces** | Global `backbone.css` + utility classes | Global `backbone.css` in `+layout.svelte` | Global `backbone.css` in `app.vue` | Linked stylesheet (`backbone.css`) |
| **Shell mode (`wide`/`laptop`/`tablet`/`phone` + `isTouch`)** | `useSyncExternalStore` hook | Reactive `$state` rune module | `ref` composable (`useShellMode`) | Singleton `EventTarget` + `data-shell` on `<html>` |
| **Expand / collapse (`Reveal`)** | Motion / WAAPI height+opacity wrapper | `slide` transition (`cubicOut` / custom bezier) | `<Transition>` with WAAPI height | CSS `grid-template-rows: 0fr -> 1fr` or WAAPI |
| **Sheet drag & Lens scrub** | Pointer/Touch ref hook + MotionValue | Svelte `use:sheetGesture` / `use:lensScrub` action | Custom directive / composable | Pointer/Touch controller writing `el.style.translate` |
| **Theme / density / motion modes** | `data-theme`, `data-palette`, `data-density`, `data-motion` attributes on `<html>` (set synchronously in `<head>` before first paint) | Same `<head>` inline script + `<html>` dataset | Same `<head>` inline script + `<html>` dataset | Same `<head>` inline script + `<html>` dataset |

---

## 2. The Core Invariant & Seven Unbreakable Laws

**Master Invariant:** *Reduce cognitive load before adding capability.* A new feature must lower — never raise — the decisions, configuration, or visual noise forced onto the user. Keep the power; sink its weight into smart defaults and progressive disclosure.

| # | Law | Engineering Mandate |
| --- | --- | --- |
| 1 | **Ten-Second Comprehension** | Every screen answers one primary question in the order a human asks it, with one obvious primary action, plain labels, and each fact stated **once**. |
| 2 | **Progressive Discovery** | Layer 1 is unmistakable; Layer 2 sits behind a labelled control; Layer 3 is expert fast-paths (shortcuts, slash commands, gestures) — **never** the only way in. |
| 3 | **Visible Trust** | Show state (`saving`, `saved on device`, `synced`, `offline`, `retry`, `conflict`) beside the affected work. Preserved user input survives every error. |
| 4 | **Intact Identity** | Deepen domain objects without creating confusing shadow duplicates. One concept = one word + one icon + one behavior across every surface. |
| 5 | **At Home on Every Device** | Recompose layouts by **viewport × pointer modality** (`wide`, `laptop`, `tablet`, `phone` + `isTouch`). Phone gets thumb-zone chrome, safe areas, and physics sheets; mouse gets desktop precision at any window width. |
| 6 | **Calm Before Power** | Strict priority order: **clarity → calm → confidence → speed → power**. Never invert this order for visual flash or feature density. |
| 7 | **Mind's Shape, Not Schema's** | Name, group, and route by human feel, never database tables or ORM nouns. Never force the user to classify storage types upfront. |

---

## 3. Reference Modules (Load Progressively by Task)

Do not guess rules from memory. Read the specific reference module(s) matching your current task before writing markup, styles, or motion:

1. **[Philosophy, Cognitive Ergonomics & Behavioral Contracts](./references/philosophy-and-laws.md)**
   *Read before product/UX decisions, copywriting, empty/error states, undo/confirmation flows, notifications, or AI assistant surfaces.*
2. **[Tokens, Surface Ladder, Refractive Glass & Geometry](./references/tokens-surfaces-and-materials.md)**
   *Read before defining colors, dark/daylight themes, cards, borders, shadows, glass blur, primary buttons, squircles, concentric radii, or z-index layers.*
3. **[Typography, Font Pairing & Microcopy Discipline](./references/typography-and-copy.md)**
   *Read before setting fonts (`Outfit` + `Sora`), type sizes, tracking/leading, prose styles, compact density overrides, or UI labels.*
4. **[Motion Physics, Pointer Dualism & Lifecycle Performance](./references/motion-and-physics.md)**
   *Read before writing transitions, springs, menu morphs, button press states, scroll animations, SVG animations, or `prefers-reduced-motion` handling.*
5. **[Apple-Style Adaptive Shell, Mobile Chrome & Sheet Physics](./references/apple-shell-and-mobile.md)**
   *Read before building app shells, sidebars, bottom docks, floating action orbs, segmented controls, lens scrubbing, bottom sheets, or touch gestures.*
6. **[Page Layout Flows, Archetypes & Skeletons](./references/page-flows-and-archetypes.md)**
   *Read before laying out any page (Workspace, Collection/Kanban, Calendar/Timeline, Matrix, Guided Wizard, Marketing Storytelling, or Legal/Docs) or loading states.*
7. **[UI Primitives, Accessibility Floor & Lint Enforcement](./references/primitives-and-enforcement.md)**
   *Read before building buttons, `⋮` menus, popovers, dialogs, composers, toasts, tooltips, or configuring Oxlint/ESLint/Stylelint design gates.*
8. **[Starter CSS Backbone (`backbone.css`)](./resources/backbone.css)**
   *Copy and adapt when bootstrapping a new project's global stylesheet (`app.css` / `global.css`).*

---

## 4. Signature Rules & Unwritten Craft Constants (Quick Reference)

- **Atmosphere over SaaS:** Deep midnight navy-indigo dark ground (`#070e1a` → `#1c2f50`) with starlight ink (`#e8edf5`) and warm lantern/moonlit accents; warm parchment daylight ground (`#f8f6f3` → `#d8d1c8`) with umber shadows (`rgba(60, 40, 10, 0.08)`). **Never** pure `#000000`, clinical `#ffffff`, neutral middle greys, or raw framework palette classes (`bg-slate-800`, `bg-white/10`).
- **Two fonts, strict roles:** `Outfit Variable` (`--font-display`) for headings, sheet/dialog/toast titles, primary buttons, and figures; `Sora Variable` (`--font-sans`) for body, rows, menus, inputs, and prose.
- **The `15px` UI sweet spot & `16px` mobile input floor:** Primary list rows, cards, and menu items sit at `15px`; micro section headers sit at `10.5px–11px` uppercase (`tracking: 0.12em–0.22em`, **never** with an icon); desktop headers use `20px` while phone headers step **up** to `22px`; mobile sheet inputs enforce `font-size: max(1rem, 16px)` to prevent iOS auto-zoom.
- **One surface elevation ladder:** `ground` → `hero-composer` → `surface-shell` → `surface-card` → `surface-item` → `surface-row` (`--row-tint` / `--row-wash`) → `surface-control` → `floating` (`surface-dialog`, `surface-floating`).
- **Lit interactive fills vs flat badges:** Primary actions use `.accent-fill` (`oklab` top-lit gradient + specular top inset + tinted drop shadow). Passive status chips and badges stay flat so they never masquerade as buttons.
- **Pointer-adaptive feedback:** Fine pointer (`mouse`) `:active` presses **inward** (`scale: 0.98`, `80ms`). Coarse pointer (`touch`) `:active` **swells outward and brightens** (`scale: 1.05`, `1.08` on phone glass icon circles, `1.025` on full-width bars + `brightness(1.08)`) so feedback is visible around the thumb.
- **Pointer-adaptive menus:** Fine pointer menus pop in (`scale: 0.96 -> 1`, `140ms`) from `--transform-origin`. Coarse touch menus **morph out of and cover their trigger** via `clip-path: inset(... round ...)` while hiding the trigger (`opacity: 0`) and guarding against the opening tap's release.
- **Concentric squircles:** Progressive `corner-shape: superellipse(1.3)` on rounded boxes; pills/circles stay `rounded-full` (`corner-shape: round`). Nested radius = outer radius minus padding (`12px` menu with `4px` padding → `8px` menu row).
- **Apple sheet grammar:** Bottom sheets are **touch-only** (`isCompact && isTouch`), dragged via rubber-banded velocity physics (`useSheetGesture`), with `X` (or `< Back`) top-left, centered `Outfit` title, and circular lit `✓` top-right — **no** bottom Cancel/Submit bars.
- **Instant route switch + geometry skeleton:** Never block navigation on data fetches. Render a view-matched `Skeleton` preserving exact header, column, and card geometry — never flash blank or `EmptyState` while loading.

---

## 5. Execution & Audit Workflow

### When Building or Modifying UI
1. **Classify the shell & archetype:** Identify which of the 7 page archetypes (`page-flows-and-archetypes.md`) apply and verify behavior across all 4 shell modes (`wide`, `laptop`, `tablet`, `phone`) × pointer types (`fine`, `coarse`).
2. **Wire the CSS backbone first:** Define or reuse tokens in global CSS (`backbone.css` / `tokens-surfaces-and-materials.md`). Never hardcode hexes, raw palette utilities, or arbitrary `z-index` values in components.
3. **Apply hierarchy & copy cuts:** Remove redundant eyebrows, labels repeating icons/titles, and boxed sub-panels. Ensure one obvious primary action and one `⋮` overflow menu per page maximum.
4. **Verify all states & modes:** Check empty, skeleton-loading, pending, offline, and error recovery states across dark, daylight, custom accent palettes, photo backgrounds, compact density, and `prefers-reduced-motion`.

### When Auditing / Reviewing Existing UI
Always present UI review findings as a single Markdown table with **`Before` | `After` | `Rule / Why`** columns (never prose-only lists):

| Before | After | Rule / Why |
| --- | --- | --- |
| Flat `#ffffff`/`#09090b` card with `border-zinc-800` and corporate blue CTA | Layered `.bg-sanctuary` ground, `.surface-card` with specular top rim, `.accent-fill` warm/seasonal CTA | Fiercely anti-SaaS & anti-corporate: build luminous, painterly atmosphere — never sterile enterprise slabs. |
| `bg-white/5 border-white/10 z-50` | `surface-card layer-floating-ui` | Use the semantic surface ladder and named `.layer-*` stack so daylight and photo modes adapt automatically. |
| `transition-all duration-300 ease-in` | `transition-[transform,opacity] duration-200 ease-(--ease-out-expo)` | Never transition `all` or use sluggish `ease-in`; keep UI transitions compositor-clean and ≤ 300ms. |
| Static boring tab bar with hard border | Floating `.glass .glass-edge` capsule dock with magnetic `LensScrub` & `.fade-scroll-y` | Cutting-edge, tactile craft over stagnant, dated chrome. |
| Bottom `Cancel` / `Save` buttons in mobile sheet | `UtilitySheet` header (`X` left, centered title, `.accent-fill` `✓` right) | Bottom action bars collide with virtual keyboards and safe areas; keep sheet commits in the top thumb-accessible header bar. |
