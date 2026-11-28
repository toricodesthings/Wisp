# Philosophy, Principles of Thinking & Behavioral Contracts

Tori Design treats an interface as **a luminous, calm extension of the user's mind — an instrument, never an administrative chore**. Every visual, spatial, and behavioral rule derives from pairing **prestige atmospheric beauty** with **deliberate editorial restraint** so neither AI-generated slop nor corporate SaaS templates ever ship.

---

## 1. Principles of Thinking (Before Touching Code)

Work like a seasoned art director and systems engineer doing a redline pass — never jump straight into scattering styles.

### A. Where Richness Lives: Quiet Chrome vs. Luminous Moments
The defining difference between AI slop and prestige craft is **where visual richness goes**:
- **Slop** smears saturation, gradients, glows, badges, and decoration across *every* chrome surface, border, button, and label until everything shouts and nothing is remembered.
- **Tori Craft** keeps structural chrome calm, cohesive, and quiet on a temperature-tuned surface ladder (with **one** semantic accent used deliberately), concentrating rich color, multi-stop light, custom shaders/SVGs, or tactile objects into **one or two focal moments** per screen — a living celestial dial, an atmospheric weather medallion, a sculpted hero chart, a rendered physical object, or a painted horizon scene. Because the surrounding glass and ink stay composed, those moments shine effortlessly.

### B. Set the Five-Line Direction First
Before designing a new product or overhauling a screen, write five short lines derived strictly from **what the product actually does and who uses it** — never from fleeting design trends:
1. **Product:** What it does and for whom, in one plain sentence.
2. **Character:** Two or three concrete, sensory words (e.g., *calm, exact, lantern-warm* or *brisk, instrument-grade, tactile*). **Banned empty words:** *clean, modern, sleek, minimal, premium, cutting-edge, seamless* — they describe every template and guide zero decisions.
3. **World:** The physical place, light, or material the product naturally inhabits (a desktop companion lives in twilight glass and warm lantern light; a maritime monitor lives near fog, charts, and beacons; an audio studio lives near anodized dials and warm VU meters). The world governs surface temperature, semantic accent hue, and imagery within Tori's material physics.
4. **Moments:** The one or two specific places on screen that earn rich material, multi-hue meaning, or bespoke visual craft (e.g., a solar sky arc, a sculpted telemetry curve, a studio-lit card or parcel). Name them explicitly.
5. **Signature:** **One** unmistakable detail only this product would have, used consistently where it belongs and nowhere else (living companion eyes, a burning ember fuse, tactile `<kbd>` keycaps, a split lap ribbon, a route trace). One signature — never five competing gimmicks.

*Brand preservation rule:* Keep any genuine existing brand mark, color, or domain identity and build the direction around it. However, a generic violet-to-blue gradient, glowing orb, or `✨` sparkle tile is **AI slop**, not a brand asset — replace or flatten it unless the user explicitly confirms it is canonical brand identity.

### C. Honest Triage (Decide How Much to Change)
Inspect the rendered screen visually before planning edits, then classify honestly:
- **Heavy Slop or Generic SaaS Template:** Pervasive tells across color, spacing, type, icons, and copy — or sterile `#fff`/`#09090b` admin boxes. Confirm the 5-line Direction with the user (unless told to proceed immediately), then execute the full ordered pass sequence in [`../SKILL.md`](../SKILL.md).
- **Light Slop (Surgical Polish):** A screen with sound bones and established identity, marred by a handful of tells. Keep its layout, brand palette, and structure; fix only what the redline audit found and list larger moment/visual opportunities as optional suggestions in your report.
- **Already Strong (No Slop):** Say so plainly. Offer at most two or three exact micro-refinements and apply them only if asked. **Never churn a strong screen just to make it look different.**

---

## 2. Designing for Real Human Energy (Neurodivergent-First)

Conventional software assumes a mythical user with uniform daily energy, tidy taxonomies, and endless patience for configuration modals. Tori Design builds for **real, overloaded human brains**:

- Users operate at sharp focus some hours and depleted, mid-call, or overwhelmed energy on others — **the interface must serve both without a "lite mode" toggle**.
- **The Unburdened / Relief Test:** When a tired user opens or glances at the software, their reaction should not be *"Look at all these widgets"* — it should be ***"Thank god this shows what matters and asks nothing of me."*** Delight is **relief** paired with **quiet charm**: an answer read in under a second, an action completed in one gesture, a slip undone in one tap.
- **Partial setup is 100% complete:** Screens with optional integrations disconnected or optional fields left blank must look poised and whole — never broken, half-empty, or nagged with setup progress bars.

---

## 3. The Priority Stack: Calm Before Power

Never invert this sequence when resolving design or engineering trade-offs:

$$\text{Clarity} \rightarrow \text{Calm} \rightarrow \text{Confidence} \rightarrow \text{Speed} \rightarrow \text{Power}$$

1. **Clarity:** Where am I? What is happening right now? What is the single obvious action?
2. **Calm:** Routine status recedes quietly; only genuine changes or active states carry luminous emphasis. Zero badge spam, pulsing chrome, or competing primary buttons.
3. **Confidence:** Honest freshness/connection state (`live`, `updated 12m ago`, `offline · Try again`), predictable spatial physics, and non-destructive Undo everywhere.
4. **Speed:** Zero-blocking navigation, near-zero idle CPU/GPU draw, optimistic updates without intermediate flicker, and instant tactile press response.
5. **Power:** Keyboard shortcuts, inline scrubbing, direct manipulation, and deep personal customization — tucked cleanly beneath calm defaults.

---

## 4. Prestige Atmospheric Fantasy — Without Cheapness or SaaS Sterility

Tori Design fuses the **painterly light, twilight/daylight skies, and intentional negative space (*ma*)** of prestige Japanese animation with **Apple-grade optical materials and physical motion**.

| Channel This (Tori Prestige Craft) | Reject This (AI Slop & SaaS Monotony) |
| --- | --- |
| Temperature-tinted surfaces (`oklab` mixes), subtle overhead specular rims (`inset 0 1px 0`), and whisper-soft (`3%–12%`) directional horizon/alcove light washes. | Stark `#ffffff` / `#09090b` enterprise slabs, corporate `#3b82f6` buttons, OR vibecoded purple-to-pink surface gradients and neon outer glows. |
| One or two bespoke focal moments (celestial arcs, tactile dials, clean data curves, painted world horizons) framed by quiet chrome. | Glossy 3D blobs, chrome liquid orbs, holographic brains, stock robots, or rainbow-bar widget clutter. |
| Restrained micro-craft: crisp line glyphs, superellipse squircles, poised `Outfit` figures, and physical springs with mass. | Gaudy RPG bevels, gamer RGB borders, cartoon clutter, emoji-stuffed labels (`New ✨`, `Beta 🚀`), or bouncy overshoot on hover. |

- **Every view belongs to the same world:** Settings, empty states, error recovery, legal docs, and third-party embeds are unfinished until harmonized into the same token, surface, and typographic language.
- **Soft is never vague:** Translucency and atmosphere never excuse low contrast. Legibility and accessibility always win — over rich wallpapers or bright scenes, deepen surface tint opacity (`[data-bg-image="on"]`) rather than stripping the atmosphere.

---

## 5. Progressive Discovery (The Three-Layer Rule)

Fewer visible controls must **never** mean fewer ways to act:

- **Layer 1 — Unmistakable:** One primary readout or action, plain human words, and defaults that work out of the box with zero configuration.
- **Layer 2 — Natural:** Secondary controls, presets, filters, and customization live one obvious step deeper (a quiet reveal, segmented switcher, alcove drill-down, popover, or top-bar sheet) with a one-tap reset to defaults.
- **Layer 3 — Expert:** Keyboard shortcuts, direct-manipulation scrubbing (dragging a timeline, lap ribbon, or chart), right-click menus, and swipe gestures accelerate power users — **never** as the sole path (every action remains reachable via standard click/tap and keyboard focus).

---

## 6. Agency, Forgiveness & Neutral State

- **Reversible by default:** Prefer inline or toast **Undo** (`5–7s` window) over confirmation modals, and soft state transitions (archive, mute, snooze, dismiss with undo) over permanent destruction. Reserve blocking confirmation (`AlertDialog`) strictly for irreversible, high-consequence actions.
- **Domain state is neutral, never punitive:**
  - Elapsed timers, offline connections, paused media, empty queues, or missed targets are **facts, not moral failures** — never paint routine domain states in alarmist error red (`--feedback-error` is reserved strictly for system/validation errors and destructive actions).
  - Never discard user input on validation, blur, or network failure; preserve drafts intact and offer a single clear recovery action (`Try again`, `Choose a place`).
- **Interruptions spend finite trust:** Avoid notification centers, unread badge counters, and uninvited popups. Ambient surfaces speak up only for rare, high-signal transitions and dismiss themselves cleanly without stealing window focus.

---

## 7. Mental-Model Vocabulary (Law 7)

Internal schemas, API providers, and state machines must never leak into user-facing copy:

- **Different in the mind = visibly distinct on screen; same in the mind = unified on screen**, regardless of which backend table or external service supplied the record.
- **Maintain one canonical glossary per product** (e.g., *Place* instead of *GeolocationCoordinates*, *Queue* instead of *PendingJobBuffer*).
- **State each fact once:** If the active tab, icon, or figure already establishes context, delete redundant uppercase kickers, repeated subtitles, and duplicate unit labels.
- **Never invent features, metrics, or claims:** Build previews and copy strictly from real or plausible domain truths; verify any quantitative marketing claim with the user before keeping it.

---

## 8. The Invisible Secretary Contract (AI Surfaces)

Whenever an interface includes generative or assistive AI:

> **AI absorbs mechanical complexity; the human owns intent.** Never mutate user data or intent uninvited.

- **Grounded, quiet voice:** Calm, terse, factual — never a chatty persona, hype-man, or productivity scold, and **never** slap `AI` or `✨` badges across routine controls.
- **Preview → Approve → Undo:** Any AI-proposed mutation renders as a concrete, inspectable diff/preview with per-item opt-out before commit, backed by one-click Undo.
- **Transparent provenance:** Learned preferences or summaries state their source plainly and can be cleared in one action.

---

## 9. Hard Behavioral & Product Anti-Patterns ("Never Build")

- **Engagement & monetization dark patterns:** Upsell nags, artificial item caps disguised as chrome, fake urgency timers, or locked `PRO` badges littered across core workflows.
- **Celebration & gamification noise:** Confetti cannons, XP bars, sound fanfares on routine clicks, or shame-inducing streak/completion gauges.
- **Forced onboarding walls:** Multi-step questionnaires blocking the user from touching a working product immediately.
- **Template anonymity:** Shipping a screen where swapping the product name for a competitor's would still look right. Push the 5-line Direction until the screen could belong to **only** this product.
