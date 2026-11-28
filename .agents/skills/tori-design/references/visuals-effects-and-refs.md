# Visuals, Moments, Code Treatments & Reference Studies

This module governs how to replace decorative AI filler with **authentic visual moments** — built in code where possible, or generated with discipline when a scene or studio object is warranted.

---

## 1. Decide Whether the Screen Needs an Image

1. **Application screens, desktop companions, settings, and dashboards almost never need generated raster images.** Their focal moments come from **live code craft**: a sculpted celestial arc, a radial dial or weather medallion, a burning fuse timeline, a rich data curve, real user/media artwork, or a tactile physical object rendered in CSS/SVG (`oklab` material gradients, specular edge, contact shadow). Generate app imagery only for empty states, onboarding, or explicit user requests.
2. **Landing heroes and editorial chapters thrive on one true visual:**
   - **With an image generation tool:** Generate a wide **World Scene** from the 5-line Direction as the full-bleed hero backdrop — subject anchored on one side, calm open sky/space on the other for the `Outfit` headline and actions, and a **real code-built product preview** rising from the bottom edge.
   - **Without an image tool (or below the scene):** Build a crisp, authentic **product preview in code** proving the headline's exact promise — one decisive workflow moment (not the entire app crammed at 40% zoom) using real components, Tori tokens, and coherent data.
3. **The One-Sentence Visual Gate:** Before generating or coding any hero visual, state what it depicts in **one plain sentence** derived from the product's world (e.g., *a small lighthouse on a dark rocky coast casting its beam into twilight mist*, or *a steaming cup of tea on a dawn windowsill*). If it takes two sentences or relies on abstract buzzwords, simplify the idea first.
4. **Banned AI Filler:** Never generate or render glossy 3D blobs, chrome liquid orbs, purple nebulas, floating cubes, neon circuit grids, holograms, glowing brains, stock robots, or generic rockets.

---

## 2. Visual Directions That Harmonize with Tori Design

Choose **one** visual language per page matching the Direction's **Character** and **World**:

- **Painterly Anime-Inspired Horizon Art (Tori Signature):** Luminous twilight, dawn, or sunlit skies with crisp clouds, directional atmospheric light, and one grounded subject — leaving calm sky for typography while `.glass` UI rises cleanly in the foreground.
- **Cinematic Atmospheric Object:** One physical object from the product's world in clean directional light against a field matched to `--ground-void` / `--ground-deep`.
- **Light & Physical Optics:** Refraction, solar/lunar arcs, prism dispersion, or gentle caustics on a deep midnight field — ideal for technical, audio, or time/telemetry tools.
- **Soft Stylized Matte 3D:** One quiet scene or object with matte surfaces and gentle rim light — suited to playful, welcoming products.
- **Product Object Render:** Studio-lit physical artifacts the product touches (payment cards, hardware, parcels, notebooks) placed as a focal moment overlapping a card edge with a soft `--ground-void` contact shadow.
- **Unified Monochrome Engraving / Print:** Single-ink illustration on warm parchment — **valid only when the entire page adopts the print world** (slapping one engraving onto an unrelated dark UI reads like a stock filter).
- **Palette-Locked Code Treatment:** Rendering an image as domain-material glyphs, halftone dots, dither, or duotone (Section 5 below).

**What Consistently Fails in Generation:**
- Asking models for *film grain, paper grain, or mottled texture* (models bake ugly repeating checker artifacts — add subtle texture in CSS/SVG only if needed).
- Busy collages with multiple competing subjects, or text/logos/buttons baked into raster pixels.
- Hard rectangular image borders whose darks clash with `--ground-void`.

---

## 3. Studio Objects & Crisp HTML-over-Hardware Composition

When placing a generated or rendered object inside UI:
- Prompt for **one object, studio-lit, at the exact layout angle** (*"tilted 18 degrees, seen slightly from above"*), on a flat background matching the page hex with a soft contact shadow and nothing else in frame.
- Cut out the background cleanly or feather edges via `mask-image`. Beware automatic background removers eating switched-off black device screens — generate screens in a flat contrasting key color or reconstruct alpha from the outer silhouette.
- **Never bake UI text into a rotated device image:** Generate the device straight-on without perspective, measure the screen rect, mount real sharp HTML/CSS UI inside it, and rotate the combined wrapper together.
- **Single-Story Rule:** Every number, name, and status inside a visual must match adjacent UI copy (if a table lists `INV-0142` for *Atelier Nori*, the card or phone preview shows the same client and figure).

---

## 4. Image Generation Workflow & 7-Part Prompt Recipe

When an image tool is available (e.g., `image-generator` subagent or an image MCP server):
1. **Confirm before spending:** Show the user the prompt, target dimensions/aspect ratio, and tool/model first whenever generation incurs cost or shapes the hero direction.
2. **Build the prompt in this exact 7-part order:**
   - **Subject:** The concrete one-sentence physical subject.
   - **Setting:** Minimal, uncluttered environment from the World.
   - **Light & Palette:** Name the exact Tori `--ground-void` / `--ground-deep` hex and light direction so edges harmonize naturally.
   - **Style:** One coherent medium (*painterly Japanese animation background art*, *cinematic studio photograph*, *matte stylized 3D*).
   - **Composition:** Explicit negative space for copy (*"subject anchored in right third, calm open twilight sky across left two-thirds and calm lower fifth"*).
   - **Exclusions:** *"No text, no letters, no logos, no UI chrome, no watermarks, no neon purple blobs."*
   - **Format:** Slot aspect ratio (`16:9` or wider for full heroes) at `2×` display resolution.
3. **Evaluate & Integrate Cleanly:** Run once, judge against the one-sentence idea and palette, and refine the prompt rather than blind-rerolling. Save as local `WebP` or `AVIF` (`2×` DPR, descriptive `alt`, `fetchpriority="high"` + explicit `width`/`height` on hero imagery for zero CLS). Feather non-matching borders into the ground using `mask-image: radial-gradient(...)` or linear edge fades.
4. **No-Tool Fallback:** If no image tool is available and the user skips connecting one, render a clean `.surface-card` / `.surface-item` slot at exact layout dimensions and squircle radius **with zero placeholder text inside** (so unfinished copy never ships accidentally), and provide the ready-to-run prompt and target filename in your report.

---

## 5. Canvas & SVG Code Treatments

Optional code treatments turn a hero visual into an artifact woven directly from the product's material. Use **at most one**, on the primary visual only — never across buttons or cards.

### A. Domain-Material Glyphs
Render an image as a character grid (`6px–10px` cell) whose glyphs come from what the product actually handles:
- **Finance / Billing:** `. : 1 7 4 0 8 $ %`
- **Developer / Infrastructure:** `. : / { } < > = #`
- **Audio / Music:** `· : c d e g a ♭ ♯`
- **Telemetry / Weather / Time:** `. · : | + ▪ °`
- **Editorial / Writing:** lowercase letters from a signature domain word

```js
export function renderGlyphScene(canvas, image, { cell = 8, chars = ". ·:|+▪", font = "ui-monospace", fps = 8 } = {}) {
  const ctx = canvas.getContext("2d");
  const cols = Math.floor(canvas.width / cell);
  const rows = Math.floor(canvas.height / cell);

  // Sample pixel luminance ONCE on load — never call getImageData inside rAF!
  const sample = Object.assign(document.createElement("canvas"), { width: cols, height: rows });
  const sctx = sample.getContext("2d", { willReadFrequently: true });
  sctx.drawImage(image, 0, 0, cols, rows);
  const px = sctx.getImageData(0, 0, cols, rows).data;

  const atlas = Object.assign(document.createElement("canvas"), { width: cell * chars.length, height: cell });
  const actx = atlas.getContext("2d");
  actx.font = `500 ${cell + 1}px ${font}`;
  actx.textAlign = "center";
  actx.textBaseline = "middle";
  actx.fillStyle = "#fff";
  [...chars].forEach((ch, i) => actx.fillText(ch, i * cell + cell / 2, cell / 2));

  const cells = [];
  for (let y = 0; y < rows; y++) {
    for (let x = 0; x < cols; x++) {
      const i = (y * cols + x) * 4;
      const light = (0.2126 * px[i] + 0.7152 * px[i + 1] + 0.0722 * px[i + 2]) / 255;
      cells.push({ x, y, light, color: `rgb(${px[i]} ${px[i + 1]} ${px[i + 2]})`, seed: Math.random() });
    }
  }

  const stamp = Object.assign(document.createElement("canvas"), { width: cell, height: cell });
  const tctx = stamp.getContext("2d");

  const draw = (step) => {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    for (const c of cells) {
      if (c.light < 0.06) continue;
      const shimmer = Math.sin(c.seed * 999 + step) > 0.92 ? 1 : 0;
      const idx = Math.min(chars.length - 1, Math.floor(c.light * chars.length) + shimmer);
      tctx.globalCompositeOperation = "copy";
      tctx.drawImage(atlas, idx * cell, 0, cell, cell, 0, 0, cell, cell);
      tctx.globalCompositeOperation = "source-in";
      tctx.fillStyle = c.color;
      tctx.fillRect(0, 0, cell, cell);
      ctx.drawImage(stamp, c.x * cell, c.y * cell);
    }
  };

  let raf = 0, last = 0, step = 0, visible = true;
  const io = new IntersectionObserver(([e]) => (visible = e.isIntersecting));
  io.observe(canvas);
  const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
  draw(0);
  if (reduced) return () => io.disconnect();

  const loop = (now) => {
    raf = requestAnimationFrame(loop);
    if (!visible || document.documentElement.hasAttribute("data-away") || now - last < 1000 / fps) return;
    last = now;
    draw(++step);
  };
  raf = requestAnimationFrame(loop);
  return () => { cancelAnimationFrame(raf); io.disconnect(); };
}
```
*(For large canvases, pre-bake tinted cell bitmaps once and redraw only the ~8% shimmering cells per step; cap canvas DPR at `2`.)*

### B. Halftone, Dither & Palette Duotone
- **Halftone Dots:** Same single-pass luminance sample, drawing `arc` circles of radius `light * (cell / 2)` in `--ink-primary` or `--accent-primary` over `--ground-void`.
- **Ordered / Error-Diffusion Dither:** Compute **once** on image load into 2–3 tokens from the active Tori ramp.
- **Palette Duotone:** Map shadows to `--ground-void` and highlights to `--accent-primary` or `--ink-primary` via SVG `<feColorMatrix>` or a grayscale layer beneath `mix-blend-mode: color` — the fastest way to bind external photography into Tori's world.

---

## 6. Annotated Visual Reference Studies (`./refs/`)

Inspect these composition studies (by Damir Sokolovsky, [@heydamir](https://x.com/heydamir), CC BY 4.0) before designing a hero, dashboard, or story reel. **Extract their compositional discipline — one focal moment, quiet surrounding chrome, headlines on calm negative space — while always rendering surfaces, light, squircles, and `Outfit` + `Sora` typography in Tori Design's luminous world (never copying their flat grey non-Tori chrome or literal subjects):**

| Study | Composition & Moment | Structural Lesson for Tori Design |
| --- | --- | --- |
| [`unslop-hero-after.webp`](./refs/unslop-hero-after.webp) | Billing hero where a paper plane woven from digits and currency glyphs crosses night sky above the rising app preview | **Moment + Signature in one:** The visual is literally made of the product's material; headline sits on calm open sky; product preview rises across the bottom fold to invite scroll. |
| [`unslop-dashboard-after.webp`](./refs/unslop-dashboard-after.webp) | Finance overview with studio-lit payment cards on one stat tile and a multi-series curve over a quiet mirrored baseline | **Richness concentration:** Chrome stays calm so two moments — one physical artifact and one hero chart where each hue names a real series — carry all color. *(In Tori Design, render the shell in Twilight `.glass` / `.surface-card` and `Outfit` `450` figures.)* |
| [`beacon-engraving.webp`](./refs/beacon-engraving.webp) | Incident-monitoring hero as a single cobalt coastal lighthouse engraving on warm paper | **World coherence:** A print medium succeeds because ink, paper ground, and headline share one unbroken world with generous open sky for copy. |
| [`meadow-3d.webp`](./refs/meadow-3d.webp) | Closing horizon chapter with soft matte 3D hills, giant wordmark tucked behind the ridge, and quiet sky navigation | **Spatial depth & restraint:** Oversized brand type integrates *into* the landscape depth rather than shouting over busy cards, leaving crisp calm sky for footer links. |
| [`story-dashboard-frames.webp`](./refs/story-dashboard-frames.webp) | Eight sequential frames from a 10-second in-place redline transformation reel | **Redline storytelling:** Nothing cuts — spacing, radii, and surfaces morph in a diagonal wave while live red measurement tags count to target values and turn white. |
