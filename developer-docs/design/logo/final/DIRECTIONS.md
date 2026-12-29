# Wisp Logo — Finalized Direction

Approved direction: **`06-lantern-drift`** (`06-lantern-drift/logo.svg`, `logo-sm.svg`, and `logo.png` — finalized).

Shipped assets:
- `apps/landing/public/logo.svg`, `apps/landing/public/logo-sm.svg`, `apps/landing/public/logo.png` (`1024×1024` RGBA PNG)
- `apps/desktop/public/logo.svg`, `apps/desktop/public/logo-sm.svg`

Open [`../drafts/preview.html`](../drafts/preview.html) or view [`../drafts/preview.png`](../drafts/preview.png) to inspect it across pure white, light paper, pitch dark, desktop wallpaper, `96px` → `16px` scales, eye-covered silhouette, and side-by-side with Cadence and Mixlog.

*(Superseded drafts `01-orbital-lantern`, `02-spirit-wisp`, `03-cozy-flame`, `04-wisp-ribbon`, and `05-hearth-spirit` are preserved in `../archive/`.)*

---

## Direction — `06-lantern-drift` (Lantern Drift · Option A)

> **5-Line Tori Direction**
> - **Product:** A calm, always-on Windows dynamic island companion with living eyes.
> - **Character:** Warm, curious, buoyant — a flickering lantern in a winter window.
> - **World:** Clear neutral glass lit from within by candlelight-cream warmth and Frost light, taking on whatever surface sits behind it.
> - **Moments:** Level `rig.js` Frost Curious eyes and starlight-cream brows looking up and right to watch two round embers drift off the flicked flame tip.
> - **Signature:** An open S-curved glass flame flicking ~15° up-right to a free rounded end above a distinct horizontal island pill.

### Anatomy & Colour Rule
- **Manifesto-Honest Colour (`MANIFESTO.md` §5, `MASCOT.md`):** Wisp owns no brand hue. The flame stroke uses a **warm neutral-grey optical rim** (`#6e6862` → `#cbc2b6`, avoiding cold steel/slate) and a **brightness ramp** from cool-neutral translucent glass at the base to **starlight cream (`#fffef9`)** at the flicked tip, with a tight, subtle `6px` bloom (`20%` alpha) so the mark stays crisp and logo-ified on pure white, pitch dark, and wallpaper.
- **Frost Light + Candlelight Warmth:** The only hue in the mark is Wisp's default **Frost** tint (in the `rig.js` eyes, faint inner halo, and two round embers). Warmth comes from light rather than a brand hue: the starlight-cream tip, soft `#fff6e2` candlelight core behind the eyes, `#fffdf9` double catchlights, and `rig.js` cheek blush.
- **See-Through Core (Option A):** No obsidian fill and no container. The open interior carries only a ~10% glass wash so wallpapers and light/dark grounds show through directly.
- **Open S-Curved Flame & Separate Island Pill (`#ld-trail`, `#ld-pill`):** The main stroke (`pathLength="1"`) opens cleanly at the top — sweeping from an inner-left flame shoulder around a soft, round belly and S-bending ~15° up-right to a free rounded tip, so it reads as a flickering flame rather than a water drop. A distinct horizontal island pill floats below a clean breathing gap.
- **Mascot Centerpiece (`#ld-mascot`):** Generated directly from `developer-docs/design/mascot/final/rig.js` (`curious` with `gazeX: 0.85, gazeY: -0.62`, `blush: 0.56`, `headTilt: 0`, starlight-cream brows included) with calibrated Frost jewel contrast so the eyes read on both pure white and pitch dark while watching the embers rather than staring at the viewer.
- **Round Soft-Glow Embers (`#ld-embers`):** Two round Frost/cream embers of different sizes (no ticks, no ✦ sparkles) continuing along the flicked tip's upper-right trajectory.
- **Small-Size Mark (`logo-sm.svg`, `≤32px`):** Simplified for `32px`–`16px` favicons and tray icons using the same expression: bold `58`-unit open S-curved flame tip, distinct horizontal island pill, and two high-placed Frost Curious eye dots with catchlights.
- **Animatable parts:** every visible shape in both SVGs sits under a `data-part` name; inline the SVG and animate with CSS `translate`, `rotate` and `scale` (`transform` replaces the part's own attribute).
