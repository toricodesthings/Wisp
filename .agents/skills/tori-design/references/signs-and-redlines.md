# Diagnostic Signs of Slop, Redlines & Story Video

Use this module when **auditing, reviewing, or unslopping** an existing interface, and before your final quality gate on newly built screens. Walk every category below, log each violation with its file/location, and pair it with the **Tori Design** fix.

> **Critical Boundary — Slop vs. Tori Craft:**
> Generic minimalists strip slop by flattening everything into dead `#141415` grey, `Inter`, flat white buttons, and zero blur. **Never flatten Tori Design into generic matte minimalism.** Keep Tori's signature luminous atmosphere (`oklab` twilight/parchment/adaptive-glass worlds, overhead `inset 0 1px 0` specular catchlights, top-lit `.accent-fill`/`.lit` primary controls, `Outfit` + `Sora` typography, `superellipse(1.3)` squircles, and damped physical springs) while ruthlessly eliminating the AI-generated and corporate SaaS tells below.

---

## 1. Surfaces, Light & Color

| Sign of Slop / SaaS Decay | Tori Design Fix |
| --- | --- |
| Purple-to-blue, violet-to-pink, or multi-hue gradients on cards, sidebars, buttons, or active nav items | Temperature-tuned `.surface-*` or `.glass` elevation step; reserve `.accent-fill` (`oklab` single-hue top-lit vertical gradient) for the single primary action. |
| Stark `#ffffff`, `#000000`, `#09090b`, or raw Tailwind `slate-*`/`zinc-*`/`blue-*` slabs | Cohesive Twilight (`#070e1a`–`#1c2f50`), Daylight parchment (`#f8f6f3`–`#d8d1c8`), or adaptive translucent OS glass (`--glass-fill`). |
| Colored outer neon glows (`shadow-[0_0_20px_rgba(139,92,246,0.5)]`), `drop-shadow` on emoji, or glowing count pills | Remove outer neon glows; build depth from surface tint steps, `1px` overhead specular catchlights (`inset 0 1px 0`), and neutral midnight/umber shadows. |
| Loud blurred color blobs or floating neon orbs competing behind text | Replace with ultra-subtle (`3%–12%`) asymmetric architectural horizon/alcove washes (`color-mix(in oklab, ...)`) or clean negative space. |
| Slop glass (thick white borders + colored outer shadow + blur stacked inside blur) | Single-layer `.glass` / `.glass-edge` (subpixel XOR perimeter rim), tint-only nested `.surface-item` children, zero nested `backdrop-filter`. |
| Neon or high-contrast colored card borders | Hairline `1px` rim (`6%–18%` white on dark, `8%–14%` umber/black on daylight). |
| Ten near-identical tinted text hexes (e.g., five lavenders) | Strictly three ink roles: `--ink-primary`, `--ink-soft`, `--ink-muted` (`≥ 0.9` opacity floor). |
| Every card, badge, and button highlighted in accent color | One semantic accent covering a small fraction of the screen (primary CTA, active indicator, or active live readout); richness lives in 1–2 focal moments. |

---

## 2. Typography

| Sign of Slop | Tori Design Fix |
| --- | --- |
| Bloated `800`–`900` ultra-bold headings or chunky oversized figures | `Outfit Variable` at `450`–`550` for poised figures/readouts and `500`–`600` for headings/CTAs (`650` max for prose `<strong>`); let scale and contrast create hierarchy. |
| Gradient-clipped text (`bg-clip-text text-transparent`) on titles, stats, or wordmarks | Solid `--ink-primary` (or `--accent-primary` only on an active live figure, such as a running timer). |
| `UPPERCASE TRACKED LABELS` spammed on every stat card, nav item, button, and chart axis (`MON TUE`) | Sentence case (`Paid this month`, `Mon`, `Tue`). Reserve `10.5px–11px` uppercase (`--ink-muted`, never with an icon) strictly for rare structural dividers or drill-down context. |
| Unchosen default `Inter` / `Arial` or 4+ competing font families | Two-voice `Outfit Variable` (`--font-display`) + `Sora Variable` (`--font-sans`), plus `--font-mono` only for code/technical tokens (or script-native pairs in RTL). |
| Mixed number precision (`$48,210` beside `$124,860.40`) or proportional jittering digits | Uniform precision per context + `font-variant-numeric: tabular-nums` everywhere numbers appear. |
| Negative letter-spacing (`tracking-tight`) on `< 16px` body/caption text | `0` tracking at `13px–18px` (`+0.01em` on small metadata); negative tracking (`-0.015em` to `-0.035em`) belongs only to display text. |
| Italic used for UI emphasis, secondary numbers, or empty states | Use `--ink-soft` / `--ink-muted` color or `500–650` weight (`font-style: normal`). |

---

## 3. Icons & Marks

| Sign of Slop | Tori Design Fix |
| --- | --- |
| Emoji used as nav icons, card headers, status markers, or inside counts (`🏠`, `🚀`, `18 👤`, `🔥`) | Crisp single-weight (`1.5–2px`) line icons from one consistent family, or plain text/numbers with no icon. |
| `✨` sparkles slapped onto buttons, headings, and badges to signal "AI" | Remove; use an icon only where it clarifies a concrete tool or action. |
| Rainbow per-row icon colors or mismatched icon sizes/strokes | Uniform size (`16px–18px`) and stroke; icons inherit `--ink-soft` / `--ink-muted` (use a small `6–8px` flat dot if categories require color coding). |
| Labels ragged horizontally because icons lack a fixed column | Fixed-width icon box + uniform `8px–12px` gap so every label aligns on one vertical axis. |
| Slop logo (emoji/sparkle inside a glossy gradient tile or glowing orb) | Clean `Outfit` wordmark paired at most with a crisp flat geometric glyph (unless user confirms existing brand asset). |

---

## 4. Spacing & Layout Rhythm

| Sign of Slop | Tori Design Fix |
| --- | --- |
| Arbitrary off-grid values (`mt-[13px]`, `ml-[7px]`, `py-[11px]`, `h-[31px]`) | Snap to the `4px` spatial scale (`2px` allowed only inside micro-controls or exact optical centering). |
| Sibling list rows or stat alcoves with uneven heights, paddings, or gaps | Equal role = identical height, padding, and gap. |
| Section headers floating equidistant between groups (or closer to the group above) | Gestalt proximity: inner gap strictly tighter than outer group gap (e.g., `24px` above section label, `6–8px` below). |
| Everything rounded to `rounded-full` pills indiscriminately — OR raw sharp corners fighting rounded siblings | Concentric squircle ladder (`superellipse(1.3)` on boxes, $R_{\text{inner}} = \max(R_{\text{outer}} - (\text{padding} + \text{border}),\ R_{\text{outer}} / 2)$); true `9999px` capsules reserved for docks, orbs, chips, and compact tactile buttons. |
| Desktop web app crushed into a narrow centered column, or equal-sized widget boxes tiled endlessly | Full desktop shell proportions (`220–280px` rail + fluid width-tiered canvas) and varied visual rhythm (compact alcoves/stats paired with one hero stage or chart). |

---

## 5. Copy, Data & Claims

| Sign of Slop | Tori Design Fix |
| --- | --- |
| Chatty greeting headers (`Welcome back, Damir! 👋`) | Name the real context, place, or time (`October 2026`, `Weather`, live clock readout). |
| Exclamation marks (`!`, `!!`) and trailing periods on buttons, labels, titles, or captions | Calm declarative phrases with zero `!` and zero trailing periods outside multi-sentence prose. |
| Unanchored deltas (`+12%!!`, `3 less`) | Always state the comparison baseline (`+12% vs last month`, `3 fewer vs last week`). |
| Verbose placeholders (`Search anything...`) & hype copy (*supercharge, seamless, unlock, magic, revolutionize, AI-powered*) | Terse labels (`Search`) and plain domain nouns stating what the product actually does and for whom. |
| `PRO`, `New ✨`, `Beta 🚀` badge litter and glowing shortcut pills | Delete unnecessary badges (or use one quiet text tag); render shortcuts as crisp `<kbd>` keycaps and counts as muted `tabular-nums`. |
| Unverified social proof (`Trusted by 10,000+ teams`, `10x faster`, sourceless 5-star/avatar strips) | Ask the user if verified; if real, state quietly and specifically — otherwise remove. |
| Fake placeholder data (`$123,456`, `[X]`, `Lorem ipsum`) or inconsistent numbers across linked views | Plausible, coherent domain numbers and names telling the exact same story across list, chart, and detail views. |

---

## 6. Charts, Heroes, Visuals & Motion

| Sign of Slop | Tori Design Fix |
| --- | --- |
| Rainbow single-series bars, glowing pill bars, sparklines stuffed into every stat card, or two equal-sized charts | One hero chart (`≥ 2/3` width or central stage) on subtle hairlines with one semantic accent/ramp; secondary data as a compact strip/table/ribbon; stat cards hold clean figures (plus at most one authentic dial/object). |
| Generic stacked-and-centered hero with `✨ Introducing 2.0` pill, 3+ CTAs, and floating purple blobs/robots/brains | Full-bleed world Scene Hero (text on calm open sky + real product rising from bottom) or Asymmetric Split (`≥ 50%` solid visual), with `1` `.accent-fill` CTA + `≤ 1` quiet secondary action. |
| Generated image with baked-in gibberish UI text or a hard rectangular border clashing against page darks | Prompt with strict text/UI exclusions, match lighting to `--ground-*`, and blend edges seamlessly via `mask-image` radial/linear feathering. |
| `animate-pulse` / `animate-ping` on static elements, `transition-all`, `ease-in` entrances, `hover:scale-105` card jumps, or scroll-jacking parallax | Remove gratuitous loops; list explicit compositor properties; use Tori's `--ease-out-expo`, pre-sampled `linear()` springs, or `SPRINGS` (`bounce ≤ 0.15`), tactile `.press`, and lifecycle-paused ambient motion. |
| Left-to-right layout with Arabic/Hebrew strings pasted in, positive/negative Arabic `letter-spacing`, or broken `12%+` signs | Apply [`./rtl-and-bidi.md`](./rtl-and-bidi.md): root `dir="rtl"` + `lang`, logical properties, selective icon mirroring, `<bdi>` isolation, `letter-spacing: 0` on Arabic, and script-native typefaces. |
| **The Template Swap Tell:** Swapping the product name for another app's still fits the screen | Push the 5-line Direction harder in copy nouns, world tint, focal moment, and the single product signature. |

---

## 7. Live Snapshot & Redline Story Video Tooling

Tori Design ships two standalone Node + Playwright utilities in [`../scripts/`](../scripts/) for visual auditing and shareable before/after transformation reels (adapted from *unslop* by [@heydamir](https://x.com/heydamir), CC BY 4.0):

### A. Capture Live Sites or Local HTML (`scripts/snapshot.mjs`)
When asked to audit or redesign a live URL or standalone HTML page without source access:
```bash
node <skill-dir>/scripts/snapshot.mjs <url-or-file> redesign/original.html [--dark | --light] [--width 1440] [--height 810]
```
- Scrolls through the page to hydrate lazy images, inlines stylesheets and assets into `original.html`, and saves `original.live.png` so you inspect what humans actually see before editing. (Describe any JS-canvas animated backgrounds from the live screenshot in your audit.)

### B. Render a 10-Second Redline Morph Video (`scripts/story.mjs`)
When the user asks for a shareable transformation video (study [`./refs/story-dashboard-frames.webp`](./refs/story-dashboard-frames.webp) first):
1. **Single morphing document (`story.html`):** Copy the original screen as step 0 (`1440px` wide, `≥ 900px` tall; never size containers from `100vh`). Declare 3–5 visible passes in `<meta name="unslop-steps" content="Spacing, Atmosphere and icons, Type and copy, Details">` and crop tightly onto the highest-impact region via `<meta name="unslop-frame" content="0 0 960">`.
2. **Additive CSS steps (`.s1`, `.s2`, …):** Change CSS values on top of identical DOM structure so padding, gaps, Tori surfaces, squircle radii, and colors tween smoothly in a top-left-to-bottom-right wave:
   - Fade old gradient/glow layers via `opacity: 0` over solid/tinted Tori surfaces underneath.
   - Write capsule radii as explicit half-heights (`22px`), never `9999px`, so corner radii interpolate smoothly across frames.
   - Crossfade emoji-to-icon replacements by stacking both inside one fixed box; reserve `<span class="swap" data-at="3"><span class="from">Old</span><span class="to">New</span></span>` strictly for changed words (`≤ 8` swaps total). Use `data-out="2"` and space-reserved `data-in="4"` for removed/added badges or legends.
3. **Live redline annotations:** Add `data-gap="sidebar"` / `data-gap="main"` (`5–7` blocks = `4–6` measured gaps per stack), `data-radius` on `2–4` controls/cards, and optional `data-slop="Gradient text"` (`≤ 5` tags). Red callouts count live as geometry settles and turn crisp white once fixed.
4. **Preview & render** (presentation-only; ship clean production code without `.s*` classes):
   ```bash
   node <skill-dir>/scripts/story.mjs story/story.html --play
   node <skill-dir>/scripts/story.mjs story/story.html story.mp4 [--wide]
   ```
   *(Requires `playwright` and `ffmpeg`; pull sample frames to verify before delivering.)*
