# Philosophy, Cognitive Ergonomics & Behavioral Contracts

Tori Design treats an interface as **a calm extension of the user's mind — a limb, not an administrative tool**. Every visual and behavioral rule derives from reducing human friction, decision fatigue, and shame.

---

## 1. Designing for Real Human Energy (Neurodivergent-First)

Conventional software assumes a fantasy user: someone with uniform daily energy, tidy taxonomies, and infinite patience for configuration modals. Tori Design designs for **real brains**:

- Users operate at high energy some days and depleted, half-asleep, overwhelmed energy on others — **the interface must work on both without a "lite mode" toggle**.
- **The Relief Test:** When an overwhelmed user opens the app after a hard week, their reaction should not be *"I feel motivated"* or *"Look at my metrics"* — it should be ***"Thank god this doesn't ask me anything."*** Delight is **relief**: a thought captured in one keystroke, a slip undone in one tap, a return that demands no apology.
- **Partial structure is 100% valid:** Objects with 80% optional fields left blank must look complete and intentional, never "unfinished" or nagged with setup checklists.

---

## 2. The Priority Stack: Calm Before Power

Never invert this sequence when resolving design trade-offs:

$$\text{Clarity} \rightarrow \text{Calm} \rightarrow \text{Confidence} \rightarrow \text{Speed} \rightarrow \text{Power}$$

1. **Clarity:** Where am I? What matters right now? What is the single obvious next step? (Comprehended in `< 10s`.)
2. **Calm:** Routine status recedes quietly; only true exceptions call for attention. Zero visual clutter, pulsing badges, or competing primary buttons.
3. **Confidence:** Visible sync/save state, predictable spatial physics, non-destructive Undo everywhere.
4. **Speed:** Zero-blocking navigation, optimistic writes showing only the final state (never intermediate flickers), instant press feedback.
5. **Power:** Rich keyboard shortcuts, natural-language input parsing, drag-and-drop, bulk actions, and deep customization — tucked one clean layer beneath calm defaults.

---

## 3. The Soul of Tori Design: Cinematic Fantasy, Unapologetic Beauty & Extreme Anti-SaaS

Every application built with Tori Design must carry an unmistakable emotional tone. Stagnant, boring, corporate software is the **antithesis** of this system.

### A. Prestige Anime-Inspired Fantasy — *Without the Cheapness*
Draw emotional and lighting inspiration from the finest painterly Japanese animation (Makoto Shinkai twilight skies, Studio Ghibli quiet sanctuaries, Violet Evergarden golden-hour clarity): **inspirational fantasy-land backdrops, luminous dusk horizons, warm lantern light piercing mist, starlit depth, and seasonal shifts**.

What separates **prestige cinematic fantasy** from **cheap fantasy gimmicks**:

| Channel This (Prestige Craft) | Reject This (Cheap / Tacky) |
| --- | --- |
| Painterly multi-radial dusk/dawn atmospheres, subtle mist, moonlit horizons, and seasonal color grading (`spring` blossom rose, `autumn` hearth copper, `winter` frost). | Neon-gamer RGB gradients, garish high-saturation purples/cyans, or chaotic particle storms competing with text. |
| Restrained celestial & botanical micro-ornaments: delicate 4-point star crests, `7px` rotated diamond corner gems on feature panels, soft drifting embers on hero CTAs. | Ornate medieval RPG borders, fake wood/parchment textures, cartoon mascots, or cluttered mobile-gacha chrome. |
| Quiet awe (*ma* — intentional negative space) where light and refractive glass frame the user's real work. | Visual noise, heavy bevels, or decorative effects that ever degrade legibility or slow down input. |

### B. Unapologetic Beauty as Engineering Leverage
Beauty is not an afterthought painted onto wireframes — it is why people love opening the software every day. Treat light, color temperature, typography, refraction, and physical motion with the same rigor as data integrity.

### C. Fiercely Anti-SaaS & Anti-Corporate
Most modern web apps look identical: stark `#ffffff` or dead `#09090b` slabs, `1px solid #27272a` grid cages, corporate `#3b82f6` blue buttons, sterile KPI cards, and cramped spreadsheet tables. **Tori Design rejects every ounce of that aesthetic:**
- **A sanctuary, never an admin panel:** Surfaces float inside a directionally lit world with soft specular top edges, frosted depth, and generous superellipse rounding.
- **Atmosphere survives scale:** Every new view, settings screen, 404 page, legal doc, or third-party embed is **another room in the same fantasy sanctuary**. Third-party widgets (auth forms, editors, pickers, charts) are **unfinished until re-skinned** into the token and surface system while preserving accessibility.
- **Soft is never vague:** Atmospheric glow and translucency never excuse low contrast. Readability and accessibility always beat an effect — if contrast drops over a rich backdrop or photo, increase surface tint opacity rather than stripping the atmosphere.
- **Personal ownership of the world:** Theme (`twilight` / `daylight`), accent palette, accent intensity (`soft` / `default` / `vivid`), seasonal presets, custom photo backdrops, density, and motion belong to the user, and every surface must hold up in every combination.

### D. Cutting-Edge & Innovative — Never Stagnant or Boring
Tori Design actively refuses safe, dated, "good enough" web patterns. Lean into the frontier of the web platform — `superellipse(1.3)` squircles, `oklab` perceptually uniform lit gradients, subpixel XOR-masked refractive glass rims, CSS `linear()` springs, scroll-driven `animation-timeline: scroll()` edge masks, `@container` size-adaptive blocks, coarse-touch `clip-path` trigger-morphing menus, magnetic liquid-lens scrubbing, and directional View Transitions — so the software feels genuinely ahead of its time.

---

## 4. Progressive Discovery (The Three-Layer Rule)

Fewer visible controls must **never** mean fewer ways to act:

- **Layer 1 — Obvious:** One primary input or action, clear human-language labels, sensible defaults requiring zero setup.
- **Layer 2 — Natural:** Optional metadata, filters, sorts, and secondary fields sit behind a clearly labelled trigger (`Details`, `Options`, `+ Add time`, `⋮`) that expands smoothly in place or opens a focused popover/sheet.
- **Layer 3 — Expert:** Keyboard shortcuts, natural-language inline tokens, right-click menus, drag-to-reorder, and swipe gestures accelerate frequent users — **but every essential action must remain completable via standard click/tap and keyboard focus alone** (no hover-only, drag-only, gesture-only, or shortcut-only actions).

---

## 5. Agency, Forgiveness & Neutral Failure

- **Reversible by default:** Prefer **Undo** over confirmation dialogs. Prefer **Snooze / Defer / Archive / Trash** over permanent deletion.
  - When a backend mutation cannot be reversed server-side, hold network dispatch behind a client-side `undoWindow` (~5–7 seconds) while immediately updating the optimistic UI; if the user taps **Undo**, cancel the pending commit cleanly.
  - Show a blocking confirmation dialog (`AlertDialog`) **only** when an action is genuinely permanent and destructive. Overusing confirmations trains users to click past them blindly.
- **Failure is neutral, never punitive:**
  - Overdue, skipped, or missed items are **not errors** and must never scream in alarmist red (`--feedback-error` is reserved strictly for system/validation failures and destructive actions).
  - Rescheduling or recovering from a missed state should take **one gesture or tap**.
  - When a network or validation failure occurs, **never discard what the user typed** — keep their draft intact in place and offer an explicit one-tap retry or recovery path.
- **Interruptions cost attention:**
  - Notifications and banners must be rare, high-signal, and deferrable in a single tap.
  - Prefer quiet in-context resurfacing at natural planning transitions over modal popups or badge spam.

---

## 6. Mental-Model Vocabulary (Law 7)

The database schema is an implementation detail; it must never leak into user-facing copy:

- **Things that feel different in the user's head must look and behave differently on screen.** (Example: a fixed appointment that simply passes, a recurring habit you tend without overdue debt, and a bill that stays owed until paid are three distinct mental objects even if stored in one table.)
- **Things that feel the same in the user's head must look and behave the same**, regardless of backend microservices or tables.
- **Establish a canonical UI glossary per product** and enforce it via lint rules (e.g., say *List* instead of *Project*, *Routine* instead of *Habit*, *Workspace* instead of *TenantOrganization*).
- **Say each thing once per screen:** If the sidebar highlights *Today* and the page `<h1>` says *Today*, never add an uppercase `"TODAY OVERVIEW"` eyebrow above it or `"Today's items"` subheading below it.

---

## 7. The Invisible Secretary Contract (AI Surfaces)

Whenever an application incorporates generative AI or automated assistance:

> **AI handles complexity. The human owns intent.** The moment AI mutates user intent uninvited, trust is broken.

- **Persona:** Calm, concise, grounded **invisible secretary** — never a peppy mascot, motivational coach, or chatty personality.
- **Preview → Approve → Commit:** Any AI action that creates, edits, reschedules, or reorganizes user records **must** render as a structured, inspectable preview card showing every field it intends to set, waiting for explicit user approval (with per-item toggle/decline) before writing, followed by Undo support.
- **Strict AI bans:** Never silently alter user data, invent urgency/deadlines, use guilt or hustle language, give unsolicited life advice, or claim *"you usually…"* without inspectable evidence.
- **Transparent memory:** Anything the system learns or remembers must be readable in plain sentences, attributable to its source, and deletable/forgettable in one click with Undo.

---

## 8. Hard Anti-Patterns ("Never Build")

Reject designs that rely on any of the following dark, stale, or noisy patterns:

- **Corporate SaaS monotony:** Generic `#fff`/`#09090b` card grids, corporate blue primary buttons, sterile `1px` dashboard boxes, or copy-pasted enterprise templates that feel stagnant, lifeless, or boring.
- **Cheap fantasy / gamer kitsch:** Heavy RPG bevels, neon RGB rainbows, gimmicky cartoon clutter, or noisy particle effects that overwhelm content or look amateurish.
- **Gamification & celebration noise:** Confetti cannons, XP bars, badges, sound fanfares on routine clicks, or productivity "scores."
- **Punitive streaks:** Mourning or announcing a broken streak in red. If streaks exist at all, they are a quiet, optional mirror that silently resets without commentary.
- **Dashboards of failure:** Charts emphasizing missed days, overdue backlogs, or declining completion percentages.
- **Forced onboarding walls:** Multi-screen mandatory questionnaires before the user can see and touch the workspace.
- **Nudge clutter:** Upsell banners, artificial item caps disguised as UI chrome, or unrequested "pro tip" popovers blocking active work.
