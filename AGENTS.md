# Wisp — Repo Rules for Agents

`developer-docs/MANIFESTO.md` holds the golden rules and must be followed. Read it before any breaking change or user-visible change (UI, copy, motion, mascot, glances, integrations). If a request conflicts with it, stop and name the rule.

## Layout

- `apps/desktop`: the island. Tauri v2; Rust in `src-tauri/`, Svelte 5 + Tailwind v4 UI in `src/`. `apps/landing`: the website (Svelte 5). Read an area's `AGENTS.md` before touching it, if it has one.
- Desktop primitives: `src/lib/platform/` wraps Tauri for the UI (`fitWindow` sizes the window to an element through the `fit` command). `src-tauri/src/island.rs` creates the window and keeps it top-centre, topmost, non-activating, focus-managed and hidden during fullscreen, while Open watches for clicks outside it (`watch_outside`, emits `outside`), and feeds the desktop cursor to the eyes (`feed_cursor`, emits `cursor`, gated by `follow_cursor`). `src-tauri/src/controls.rs` owns the tray, the global hotkey (`HOTKEY`), the `autostart`/`quit` commands and autostart; hotkey and tray emit `toggle` with `{ keyboard: true }` for `onToggle`. Tokens and the `glass` / UI primitives live in `src/app.css`. Reuse these; never define, size or place the window in `tauri.conf.json` or other code.
- `src/lib/island/notch.ts` owns the state sizes (`NOTCH`, `LIVE`, `PEEK`, `GLANCE`, `OPEN_WIDTH`) and `src/lib/island/state.ts` owns state transitions; `tests/notch.test.ts` checks the mascot still fits `NOTCH` at the right detail level (`lodFor`). The island morphs with the `--ease-unfold`/`--ease-fold` springs in `src/app.css` (`tests/motion.test.ts` bounds their bounce; the island deliberately springs more than Tori's 0.15 cap); its window holds the larger size until the glass has settled.
- `src/lib/pages/` holds Home, Clock and Settings; `src/lib/modules/` holds pure module logic (`*.ts`, tested) beside its reactive store (`*.svelte.ts`); `src/lib/ui/` holds shared primitives; `src-tauri/src/` adds `media.rs`, `audio.rs` and `location.rs`.
- Tests live in each app's `tests/` (Rust integration tests in `apps/desktop/src-tauri/tests/`), never next to source.
- Skills live in `.agents/skills/`, each symlinked from `.claude/skills/`.
- If `graphify-out/graph.json` exists, use `graphify query|explain|path` before grepping across files. It lags uncommitted edits.

## Design

- All UI follows Tori Design: load the `tori-design` skill before any UI, styling or motion work. Load `tauri-v2` for window, IPC or capability work and `svelte5-best-practices` for components.
- The mascot lives in `apps/desktop/src/lib/mascot/` and implements `developer-docs/DESIGN_RIG.md`. Change the reference rig (`developer-docs/design/mascot/rig.js`) first; `rig.ts` must render byte-identically to it.
- Wisp is Cadence's sibling: reuse Cadence's fonts (Outfit display, Sora text), rounding and layout language. When unsure how something should look, read the matching surface in `../Cadence/apps/frontend` (read-only, never import from it).

## Before planning, coding or fixing

Follow these rules:

- **Think first:** trace the flow and state your assumptions. Ask before writing the plan, not inside it.
- **Simplest thing:** reuse what exists and add nothing speculative.
- **Surgical:** every changed line traces to the request. Tests, the CHANGELOG bullet and stale AGENTS.md lines count as part of it.
- **Verifiable:** for a bug, write a failing test in `tests/`, then fix the root cause.
- **Comments:** default is none. Write one only for a non-obvious why the code can't show (hidden constraint, workaround, surprising invariant), one line. Never restate the code, narrate history, or leave section banners. Never put rules, conventions or "must/never" instructions in comments; rules live in `AGENTS.md` or the manifesto, enforced by lint or tests.

## Commands

- Development happens in WSL only. `C:\dev\Wisp` (`/mnt/c/dev/Wisp`, override with `WISP_WINDOWS_DIR`) is a build mirror: never edit it.
- `pnpm dev:windows`: mirrors the repo to Windows, runs the real island there (`tauri dev`, HMR, Rust rebuild on save) and copies every save across while it runs. Topmost, focus, transparency and DPI are only accurate this way.
- `pnpm sync:windows`: one-shot mirror (~2s, gitignored files skipped). Run it after edits when `dev:windows` isn't running.
- `pnpm dev:desktop`: `tauri dev` on the current OS; under WSL the window is a rough stand-in.
- `pnpm dev:preview`: the UI in a browser at `127.0.0.1:1420` over a stand-in wallpaper, with HMR.
- `pnpm format` (oxfmt + rustfmt), `pnpm lint` (oxlint, oxfmt check, jscpd), `pnpm lint:rust` (rustfmt check + clippy), `pnpm test` (JS + Rust).

## Gates

- `pnpm typecheck`, `pnpm lint` and `pnpm test` must pass. jscpd allows zero clones: extract a shared primitive instead.
- After a Rust change, `pnpm lint:rust` must pass with no warnings.
- oxlint reads only the `<script>` of `.svelte` files, so markup rules (Tori tokens, focus rings, no `title`) are checked in review.

## Versions and changelog

- The version lives only in root `package.json`; never type it elsewhere (`apps/desktop/scripts/sync-version.mjs` copies it into the desktop app). Never bump or tag by hand. Run `pnpm release` only when the user asks.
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
