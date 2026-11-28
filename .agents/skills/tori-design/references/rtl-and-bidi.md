# Right-to-Left (RTL) & Bidirectional Interface Engineering

Apply this module whenever designing, building, localizing, or auditing interfaces in **Arabic, Persian, Urdu, Hebrew**, or any context with `dir="rtl"`. **Where any rule here differs from the Latin defaults in [`./typography-and-copy.md`](./typography-and-copy.md) or layout guides, this module wins.**

Most broken RTL interfaces are not merely sloppy — they are left-to-right layouts with translated strings dropped in, forcing the eye to read words right-to-left inside chrome that flows left-to-right. Fix **spatial direction first**, then apply Tori Design's material, spacing, and copy passes.

---

## 1. Document Direction & Logical CSS Architecture

1. **Root Attributes Are Mandatory:** Set both `dir="rtl"` and the exact `lang` tag on `<html>` (e.g., `<html lang="ar" dir="rtl">`, `lang="fa"`, `lang="ur"`, `lang="he"`). Omitting them breaks browser fallback font selection, line-end punctuation placement, and assistive tech reading order.
2. **Logical Properties Everywhere:** Write layout geometry exclusively with CSS logical properties so the entire shell mirrors automatically without duplicate stylesheets:
   - `margin-inline-start` / `margin-inline-end` (Tailwind `ms-*`, `me-*`)
   - `padding-inline-start` / `padding-inline-end` (`ps-*`, `pe-*`)
   - `inset-inline-start` / `inset-inline-end` (`start-*`, `end-*`)
   - `text-align: start` / `end` (`text-start`, `text-end`)
   - `border-start-start-radius`, `border-end-start-radius` (`rounded-s-*`, `rounded-e-*`)
   - Physical `left`, `right`, `ml-*`, `mr-*`, or `text-left` inside shared UI components is a bug unless anchoring a physically invariant canvas coordinate.
3. **Full Shell Mirroring:**
   - Primary navigation sidebar docks on the **right**; brand mark sits **top-right**; inspector/detail rail opens on the **left**.
   - In action pairs, the primary `.accent-fill` / `.lit` button sits on the **right** (`inline-start`) and secondary action to its left.
   - Progress bars, timer fuses, sliders, and steppers fill **from right to left**.
   - Mobile `Sheet` headers mirror automatically (`✕` or `<` back chevron — now pointing **right** `>` — sits on `inline-start` right; confirm `✓` sits on `inline-end` left).
   - **Never** mirror containers with `transform: scaleX(-1)` — it flips text and numerals backward.

---

## 2. Selective Icon Mirroring

- **DO mirror icons representing spatial direction, sequence, or text flow:** back/forward arrows, breadcrumb and pagination chevrons, undo/redo, reply/forward arrows, send paper-planes, sidebar/drawer toggles, and indented list icons (`[dir="rtl"] .icon-directional { scale: -1 1; }`).
- **DO NOT mirror universal symbols, physical objects, or time/media transport:** play/pause/scrub media controls (timeline playback stays universal unless explicitly localized), analog clock hands, checkmarks (`✓`), search magnifiers, microphones, weather glyphs, logos, or icons containing Latin characters.

---

## 3. Bidirectional (`BiDi`) Text Isolation & Inputs

- **Isolate Embedded LTR Tokens:** Wrap Latin product names, version tags (`v2.4`), file paths, code snippets, emails, and URLs appearing inside RTL sentences in `<bdi>` (or `unicode-bidi: isolate`) so adjacent Arabic/Hebrew punctuation never jumps to the wrong side.
- **Signed Deltas & Figures (`+12%`, `-3`):** Always wrap signed numbers in `<bdi dir="ltr">+12%</bdi>`. Unisolated signs detach in RTL and render backward as `12%+`.
- **User-Generated Strings:** Wrap dynamic names, titles, and search queries in inline `<bdi>` (or inline `dir="auto"`). **Never** put `dir="auto"` on a `<td>`, `<th>`, or block row container, or mixed rows will randomly flip column alignment and collide with neighbors.
- **Technical Inputs:** Keep email, URL, phone number, OTP, and code `<input>` fields `dir="ltr"` with `text-align: end` (when resting in an RTL form) so characters type naturally left-to-right while aligning cleanly along the right form axis.

---

## 4. Numeral Systems & Columnar Alignment

- **Pick One Digit System per Screen — Never Mix:** Choose either Western Arabic digits (`0–9`, standard in North Africa, Israel, and technical/developer interfaces) or Eastern Arabic-Indic (`٠–٩`, suited to Gulf/Levant editorial, cultural, or traditional contexts) / Persian (`۰–۹` for `lang="fa"`). Mixing `٣` beside `3` on one screen is an immediate slop tell.
- Format numbers programmatically via `Intl.NumberFormat` (`"ar-SA"`, `"ar-EG"`, `"fa-IR"`, or `numberingSystem: "latn"`), enforce `font-variant-numeric: tabular-nums`, and align numeric table columns to `inline-end` (the **left** edge in RTL).

---

## 5. RTL Font Pairings & Hard Overrides Over Tori's Latin Ladder

Never let an Arabic or Hebrew interface fall back from `Sora` / `Outfit` to generic OS system fonts, and avoid unchosen `Cairo` / `Tajawal` defaults everywhere unless part of an established brand. Pair a script-native variable/multi-weight family with Tori's Latin voices (`Sora` / `Outfit` or matching Plex/Readex Latin) so mixed lines share one optical weight:

| Character & Domain | Primary RTL UI Family | Display / Literary Partner | Latin Partner |
| --- | --- | --- | --- |
| **Calm, instrument-grade, technical** | `IBM Plex Sans Arabic` | `IBM Plex Mono` (figures/tokens) | `Sora` / `IBM Plex Sans` |
| **Warm, human, atmospheric (Tori default)** | `Readex Pro` | `Reem Kufi` (hero display only) | `Sora` + `Outfit` |
| **Universal everyday / multi-script** | `Noto Sans Arabic` | `Noto Kufi Arabic` (display) | `Sora` / `Noto Sans` |
| **Persian-first (`lang="fa"`)** | `Vazirmatn` | `Vazirmatn` (`500–600`) | `Sora` + `Outfit` |
| **Hebrew (`lang="he"`)** | `Rubik` or `Heebo` | `Rubik` (`500–600`) | `Sora` + `Outfit` |
| **Urdu prose (`lang="ur"`)** | `Noto Sans Arabic` (UI chrome) | `Noto Nastaliq Urdu` (reading prose) | `Sora` |
| **Literary, heritage, scripture** | `IBM Plex Sans Arabic` (UI chrome) | `Amiri` / `Noto Naskh Arabic` (`Amiri Quran` for mushaf text) | `Sora` |

### Five Non-Negotiable Typographic Overrides
1. **Arabic `letter-spacing` Is Strictly `0` Everywhere:** Any positive or negative tracking (`-0.02em` on display headings or `+0.18em` on `.micro` labels) **tears cursive Arabic letter joins apart**! Override `:lang(ar), :lang(fa), :lang(ur), [dir="rtl"] { letter-spacing: 0 !important; }` across headings, buttons, and micro headers alike.
2. **No Casing Transforms:** Arabic and Hebrew have no uppercase/lowercase; `.micro` section labels establish hierarchy purely via size (`12px–13px`), `500–600` weight, and `--ink-muted` color.
3. **No Italic (`font-style: normal`):** Arabic has no native italic; browser-slanted glyphs look broken. Use ink tone or `500–600` weight.
4. **Larger Optical Size Floor:** Arabic x-height reads smaller than Latin at equal pixel size. Step body rows to **`15px–17px`** and never drop captions or chips below **`13px`**.
5. **Generous Line-Height for Marks & Dots:** Tight Latin hero leading (`1.04`) clips upper/lower dots and *harakat* diacritics. Enforce **`1.6–1.8` line-height on body prose** and **`1.3–1.4` on headings**. Never force-justify short UI labels or stretch words with *tatweel* (`ـ`) to pad widths.

---

## 6. RTL Copy, Punctuation & Quoted / Sacred Text

- **Native Punctuation:** Use Arabic comma `،`, semicolon `؛`, question mark `؟` (zero space before, one space after), and consistent quotes (`«»` or `""`).
- **Natural Register & Zero Hype:** Rewrite stiff word-for-word English translations (such as `ال` jammed onto English nouns or mixed dialects across neighbor buttons) into calm, idiomatic Modern Standard Arabic (or one deliberate brand dialect). Ban Arabic AI-slop buzzwords (`ثوري`, `سحري`, `مذهل`, `بلا حدود`, `بضغطة زر`, `مدعوم بالذكاء الاصطناعي`), chatty `أهلاً بعودتك! 👋` greetings, exclamation marks, and verbose `ابحث عن أي شيء...` placeholders (write `بحث`).
- **Scripture, Hadith & Classical Poetry Integrity:** Copy verses **verbatim** from a verified source with full vocalization — never paraphrase, truncate mid-verse, or invent placeholder scripture (leave a clean documented slot if awaiting user source text). Set in a dedicated reading face (`Amiri Quran` / `Amiri`), mark verse endings with `۝` (`U+06DD`) in the screen's digit system rather than glowing pills, and **never** apply gradients, neon glows, outlines, or animations to sacred or literary text.
