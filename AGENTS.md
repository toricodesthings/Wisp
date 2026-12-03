# Wisp — Repo Rules for Agents

`developer-docs/MANIFESTO.md` holds the golden rules and must be followed. Read it before any breaking change or user-visible change (UI, copy, motion, mascot, glances, integrations). If a request conflicts with it, stop and name the rule.

## Layout

- `apps/desktop`: the island. Tauri v2; Rust in `src-tauri/`, Svelte 5 + Tailwind v4 UI in `src/`. `apps/landing`: the website (Svelte 5). Read an area's `AGENTS.md` before touching it, if it has one.
- Desktop primitives: `src/lib/platform/` wraps Tauri for the UI (`fitWindow` sizes the window to an element through the `fit` command). `src-tauri/src/island.rs` creates the window and keeps it top-centre, topmost, non-activating, focus-managed and hidden during fullscreen, while Open watches for clicks outside it (`watch_outside`, emits `outside`), watches desktop keyboard activity outside Wisp (`watch_typing`, emits `desktop-typing` without reading or storing keys), and streams the desktop cursor to the eyes (`feed_cursor` over the `subscribe_cursor` Channel; parks unless `follow_cursor` is on, the emotion tracks it, the island is shown and the display is on, and polls slower once the pointer rests). `src-tauri/src/controls.rs` owns the tray, the global hotkey (`HOTKEY`), the `autostart`/`quit` commands and autostart; hotkey and tray emit `toggle` with `{ keyboard: true }` for `onToggle`. Tokens and the `glass` / `float` / `orb` / `row` / `toggle` utilities live in `src/app.css`. Never define, size or place the window in `tauri.conf.json` or other code.
- `src/lib/island/notch.ts` owns the state sizes (`NOTCH`, `LIVE`, `PEEK`, `GLANCE`, `OPEN_WIDTH`, `openWidth` (880 on horizon Notes), `NAV_SLOTS` (6 horizon)) and `src/lib/island/state.ts` owns state transitions; `tests/notch.test.ts` checks the mascot still fits `NOTCH` at the right detail level (`lodFor`). The island morphs with the `--ease-unfold`/`--ease-fold` springs in `src/app.css` (`tests/motion.test.ts` bounds their bounce; the island deliberately springs more than Tori's 0.15 cap); its window holds the larger size until the glass has settled.
- `src/lib/pages/` holds Home, Clock, Weather, Music, Finance, System, Notes, Settings and Customize, each its own lazy chunk (`LOADERS` in `Island.svelte`; `Tabs` hover calls `preloadPage` through `island/warm.ts`) (Settings' Mascot row swaps in Customize: eye tint and `settings.face`, the resting-face overrides `mascot/face.ts` feeds to `createWisp` as `base`, which every emotion is drawn on; `ui/Group.svelte` and `PrefRow.svelte` are the shared settings card and row, `primitives/Slider.svelte` the range control; System reads live frames from `system.rs`; in the browser preview it shows fixtures from `modules/systemFixtures.ts` and `?scene=` picks one; `modules/financeFixtures.ts` and `modules/notesFixtures.ts` do the same for Finance and Notes; all load through `__WISP_PREVIEW__` so Tauri builds exclude them, `pending` shows the loading twins; CPU temperature comes from the sensor service once the user Allows it in `ui/system/ConsentSheet.svelte`; Notes uses TipTap in `ui/notes/` with pure serializer `modules/noteText.ts` and write-through `modules/saver.ts`); `src/lib/log.ts` is the single frontend log factory (`ext`/`warn`/`error` only; Oxlint allows `console.*` only here) backed by pure `src/lib/logCore.ts` (redaction, URL sanitization, ring coalescing); `src/lib/dev/` (`DevTab.svelte`, `logStore.svelte.ts`, `bridge.ts`) is dynamically imported behind `import.meta.env.DEV` so Settings → Dev is excluded from production builds; `src/lib/modules/` holds pure module logic (`*.ts`, tested) beside its reactive store (`*.svelte.ts`); `src/lib/ui/primitives/` holds the barebone controls (`Button` variant `control`|`lit`|`ghost`, `size` `chip`|`sm`|`md`|`lg` or a diameter, `pressed`; `Segmented` choices with optional `swatch`/`dot`; `Skeleton` the loading block (`w`/`h`/`r`); `Glide`/`Mark` the sliding indicator; `HoverPlate`/`Plate` the hover highlight that slides between siblings; `reorder.ts` pointer drag-reorder helpers); `src/lib/ui/` holds shared components built on them (`Tabs` is the page nav, deliberately not `Segmented`, and overflows into its `more` slot (a `Menu`); `Search` is the only search field); feature code never restyles a primitive's fill or hover, and never hand-builds what a shared piece covers: choices → `Segmented`, buttons, chips and round icon buttons → `Button`, keycaps → `<kbd>` (styled in `app.css`), hover highlights → the `row` utility or `HoverPlate`, floating surfaces (menus, tooltips) → the `float` utility, loading → a `Skeleton` twin drawn by the component that draws the data (`pending` on `Widget`/`Anchor`/`HomeAlcove`), never "Loading…" text, dropdowns → `Menu` (fits its clipping ancestor, scrolls its list), `OutputPicker` is the only audio output menu; one control keeps one size and icon treatment on every page of a layout, and a missing shared piece gets built in `lib/ui/` before a second copy; a component's look goes in its scoped `<style>`, Tailwind classes only place it (`min-w-0`, `truncate`, flex/gap/margin on the scale); `src-tauri/src/` adds `http.rs` (the one lazy `reqwest` pool with gzip + brotli, and `Singleflight` that merges concurrent identical requests; Yahoo keeps its own client in `FinanceState`), `logging.rs` (`tracing` + `tracing-subscriber` + `WispLayer`, panic hook, secret redaction, dev-only ring buffer & `"log:entry"` stream, `release_max_level_warn` in release), `backdrop.rs` (live Windows Composition backdrop blur, wallpaper-sampled Mica fallback and `UISettings` transparency watcher), `media.rs`, `audio.rs`, `waveform.rs`, `spotify.rs` (PKCE loopback sign-in, Credential Manager token, Web API; tokens never reach the UI), `lyrics.rs` (LRCLIB then NetEase, one lookup per track at a time, debounced disk cache), `finance.rs` (Yahoo Finance REST/WS, Coinbase & Kraken crypto WS, Kraken OHLC crypto charts with Yahoo fallback, CoinPaprika dominance, Alternative.me FNG, RSS news), `location.rs`, `system.rs` (one 1 s sampler thread while a System page is subscribed: PDH, DXGI, D3DKMT, optional `nvml.dll`, drives, power mode; Windows code in `system/win.rs`), `network.rs` (active interface rates every tick; pings and Wi-Fi lookups only while `watch_network_detail` is on), `speedtest.rs` (Cloudflare speed test, streamed upload, one live meter per phase, cancel flag checked every 100 ms), `notes.rs` (files in `app_data_dir()/notes`, atomic writes, id-validated, off-thread I/O and search), `export.rs` (save dialog from Rust only, DOCX via `docx-rs`, PDF via WebView2 `PrintToPdf` in a script-free off-screen window) and `sensors.rs` + `bin/wisp-sensors.rs` (CPU temperature: the LocalSystem `WispSensors` service is the only code that opens PawnIO, runs from an admin-only `%ProgramFiles%\Wisp Sensors` copy, reads temperatures only and answers one byte on `\\.\pipe\wisp-sensors`; Wisp only asks the pipe and elevates `wisp-sensors.exe install|uninstall`, and reinstalls once when the service's `build` differs from `sensors::BUILD`, the `build.rs` fingerprint of the service sources and PawnIO pins).
- Tests live in each app's `tests/` (Rust integration tests in `apps/desktop/src-tauri/tests/`).
- Skills live in `.agents/skills/`, each symlinked from `.claude/skills/`. Tori Design (`tori-design`, `tori-review`) is the `tori-design@toricodesthings` plugin, with `.agents/skills/` symlinks into `../Toris Design`; edit it only in that repo.
- If `graphify-out/graph.json` exists, use `graphify query|explain|path` before grepping across files. It lags uncommitted edits.

## Design

- All UI follows Tori Design: load the `tori-design` skill/plugin before any UI, styling or motion work. Load `tauri-v2` for window, IPC or capability work and `svelte5-best-practices` for components.
- `$effect` is essentially banned, like React's `useEffect`. Use `$derived`, event handlers, `{#key}`, attachments or actions instead. Allowed only when nothing else works (a browser/Tauri subscription, a third-party imperative API); say why in a one-line comment.
- The mascot lives in `apps/desktop/src/lib/mascot/` and implements `developer-docs/MASCOT.md`. Change the reference rig (`developer-docs/design/mascot/final/rig.js`) first, following `developer-docs/design/AGENTS.md`; `rig.ts` must render byte-identically to it.
- Wisp is Cadence's sibling: reuse Cadence's fonts (Outfit display, Sora text), rounding and layout language. When unsure how something should look, read the matching surface in `../Cadence/apps/frontend` (read-only, never import from it).

## Before planning, coding or fixing

Follow these rules:

- **Think first:** trace the flow and state your assumptions. Ask before writing the plan, not inside it.
- **Simplest thing:** reuse what exists and add nothing speculative. Order: skip it if unneeded (name skipped extras in one line), existing code, platform feature, installed dependency, then minimum new code. Never add a dependency for a few lines. No wrapper, option, config or "for later" code; deletion beats addition; keep the existing layers and conventions.
- **Surgical:** every changed line traces to the request. Tests, the CHANGELOG bullet and stale AGENTS.md lines count as part of it. List every place the change must reach (callers, tests, fixtures, config, exports) and finish all of them. Code you move or merge keeps its error handling and validation.
- **Verifiable:** for a bug, grep every caller of the function you touch, write a failing test in `tests/`, then fix the root cause once in the shared code. New non-trivial logic (branch, loop, parser, security) gets one small test.
- **Never cut:** validation at trust boundaries, error handling that prevents data loss, security, accessibility.
- **Comments:** default is none. Write one only for a non-obvious why the code can't show (hidden constraint, workaround, surprising invariant), one line. Never restate the code or narrate history. Never put rules, conventions or "must/never" instructions in comments; rules live in `AGENTS.md` or the manifesto, enforced by lint or tests. A shortcut with a known limit is the exception: `shortcut: <the limit>, <when to upgrade>`.
- **Report:** end the reply with one or two lines: what you skipped or didn't check, and any risk the user must know.

## Commands

- Development happens in WSL only. `C:\dev\Wisp` (`/mnt/c/dev/Wisp`, override with `WISP_WINDOWS_DIR`) is a build mirror: never edit it.
- `pnpm dev:windows`: mirrors the repo to Windows, runs the real island there (`tauri dev`, HMR, Rust rebuild on save) and copies every save across while it runs. Topmost, focus, transparency and DPI are only accurate this way.
- `apps/desktop/scripts/fetch-pawnio.mjs` (run by the desktop `dev` and `build` scripts, Windows only) downloads the pinned PawnIO files into `src-tauri/resources/pawnio/` (gitignored) and fails on a SHA-256 mismatch; bump the pins and `THIRD_PARTY_NOTICES.md` together.
- `pnpm sync:windows`: one-shot mirror (~2s, gitignored files skipped). Run it after edits when `dev:windows` isn't running.
- `pnpm dev:desktop`: `tauri dev` on the current OS; under WSL the window is a rough stand-in.
- `pnpm dev:preview`: the UI in a browser at `127.0.0.1:1420` over a stand-in wallpaper, with HMR.
- `pnpm format` (oxfmt + rustfmt), `pnpm lint` (oxlint, oxfmt check, jscpd), `pnpm lint:rust` (rustfmt check + clippy), `pnpm test` (JS + Rust).

## Gates

- `pnpm typecheck`, `pnpm lint` and `pnpm test` must pass. jscpd allows zero clones: extract a shared primitive instead.
- After a Rust change, `pnpm lint:rust` must pass with no warnings.
- `tools/oxlint-wisp.mjs` lints Svelte markup and `<style>` as well as scripts. A new deterministic convention becomes a rule there, with a case in `apps/desktop/tests/fixtures/lint-bad.svelte`, never a line here.

## Versions and changelog

- The version lives only in root `package.json`; never type it elsewhere (`apps/desktop/scripts/sync-version.mjs` copies it into the desktop app; the UI gets it as `__WISP_VERSION__` from `apps/desktop/release-info.ts`, which fails the build if `CHANGELOG.md` has no `## [x.y.z]` for it). Never bump or tag by hand. Run `pnpm release` only when the user asks.
- A user-visible change gets one plain-language bullet (≤120 chars) under `## [Unreleased]` in root `CHANGELOG.md`. Internal-only work gets none.

## AGENTS.md and README.md

- `AGENTS.md` is for agents only. Humans never read it, so write terse rules for agents.
- `README.md` files are for humans only. Never read one for context; it is not a source of rules. `developer-docs/README.md` is the exception.
- Edit a `README.md` only when the user asks, or when your change makes a line in it wrong.
- Never link an `AGENTS.md` from a README, or a README from an `AGENTS.md`.
- `AGENTS.md` describes the code as it is now. Fix any line your change makes wrong; edit, don't append. No history or plans.

## `developer-docs/` (untracked, readable)

- Git-ignored but local and always present. Search tools that respect `.gitignore` skip it, so read it by explicit path.
- `README.md` (start here), `MANIFESTO.md`, `updates/` (plans in flight), `archive/` (shipped plans, frozen).
- **Every plan goes to `developer-docs/updates/X.Y.Z.md`** (the target version, from `TEMPLATE.md`), automatically, without being asked. One file per update; audits and follow-ups are sections in it.
- Plans are implementation-ready unless the user says otherwise: decisions made, no open questions, each step names files, symbols, the exact change and its test. Another agent must be able to build it cold.
- Never create docs under `apps/`. Never link to `developer-docs/` from committed files.
