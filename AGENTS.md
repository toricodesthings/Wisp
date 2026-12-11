# Wisp — repo rules for agents

Windows desktop island companion (Tauri v2, Rust, Svelte 5). `developer-docs/MANIFESTO.md` holds the golden rules; read it before any breaking or user-visible change, and stop if a request conflicts with it.

## Where to go

| Task | Read first |
| --- | --- |
| Desktop UI (Svelte, pages, island) | `apps/desktop/AGENTS.md` |
| Rust backend (window, tray, sensors) | `apps/desktop/src-tauri/AGENTS.md` |
| Mascot | `apps/desktop/src/lib/mascot/AGENTS.md`, `developer-docs/MASCOT.md` |
| Website | `apps/landing/AGENTS.md` |
| Plans, design, changelog, releasing | `developer-docs/AGENTS.md` |
| Blast radius (code map) | `developer-docs/map/AGENTS.md` |

## Principles

- Follow Tori Design: load `tori-design` for UI/styling/motion, `tauri-v2` for window/IPC/capabilities, `svelte5-best-practices` for components.
- Wisp is Cadence's sibling: reuse Outfit display, Sora text, rounding, and layout language. Read `../Cadence/apps/frontend` when unsure (never import).
- `tools/oxlint-wisp.mjs` lints Svelte markup, `<style>`, and scripts; add deterministic rules there with a case in `apps/desktop/tests/fixtures/lint-bad.svelte`.

## Gotchas

- **WSL only:** `C:\dev\Wisp` (`/mnt/c/dev/Wisp`, override `WISP_WINDOWS_DIR`) is a build mirror — never edit it.
- **PawnIO:** `apps/desktop/scripts/fetch-pawnio.mjs` fetches pinned files into `src-tauri/resources/pawnio/` with SHA-256 checks; bump pins and `THIRD_PARTY_NOTICES.md` together.
- **Version sync:** `apps/desktop/scripts/sync-version.mjs` syncs root version; `apps/desktop/release-info.ts` exposes `__WISP_VERSION__` (requires matching `CHANGELOG.md` heading).
- **Skills & graph:** `tori-design`, `tori-review`, `tori-repo` symlink to `../Toris Design`; edit only there. Use `graphify query|explain|path` when a graph exists.

## Commands and gates

- `pnpm dev:windows` (Windows mirror + HMR), `pnpm sync:windows` (one-shot mirror), `pnpm dev:desktop`, `pnpm dev:preview` (`127.0.0.1:1420`).
- Gates: `pnpm typecheck`, `pnpm lint` (oxlint, oxfmt, jscpd zero-clone), `pnpm test` (JS + Rust), `pnpm lint:rust` after Rust changes. `pnpm format` formats both.

## Before planning, coding or fixing

- **Think first:** trace the flow and state your assumptions. Ask before writing the plan, not inside it.
- **Simplest thing:** reuse what exists and add nothing speculative. Order: skip it if unneeded (name skipped extras in one line), existing code, platform feature, installed dependency, then minimum new code. Never add a dependency for a few lines. No wrapper, option, config or "for later" code; deletion beats addition; keep the existing layers and conventions.
- **Surgical:** every changed line traces to the request. Tests, the CHANGELOG bullet and stale `AGENTS.md` lines count as part of it. List every place the change must reach (callers, tests, fixtures, config, exports) and finish all of them. Code you move or merge keeps its error handling and validation.
- **Verifiable:** for a bug, grep every caller of the function you touch, write a failing test, then fix the root cause once in the shared code. New non-trivial logic (branch, loop, parser, security) gets one small test. Tests live in the area's `tests/`, mirroring its source tree, never beside source.
- **Never cut:** validation at trust boundaries, error handling that prevents data loss, security, accessibility.
- **Deterministic first:** a convention a script can check becomes a lint rule or a test with a failing fixture, never a new `AGENTS.md` line. Typecheck, lint and tests outrank your own review.
- **Comments:** default is none. Write one only for a non-obvious why the code can't show (hidden constraint, workaround, surprising invariant), one line. Never restate the code, narrate history or put rules in comments. A shortcut with a known limit is the exception: `shortcut: <the limit>, <when to upgrade>`.
- **Report:** end the reply with one or two lines: what you skipped or didn't check, and any risk the user must know.

## Agent files and docs

- `AGENTS.md` is the source of truth and is for agents only. `README.md` is for humans only. Never read a README for context, never link one from the other, and edit a README only when the user asks or your change makes a line in it wrong.
- Every `AGENTS.md` has a `CLAUDE.md` beside it holding `@AGENTS.md`. Content goes in `AGENTS.md`, never the pointer.
- Read every `AGENTS.md` from the root down to the files you touch. Each describes the code as it is now: fix any line your change makes wrong; edit, don't append; no history or plans. One fact, one home: the nearest `AGENTS.md` to the code it describes.
- `developer-docs/` is private (git-ignored) and holds every doc: manifesto, plans, design, map. Start at `developer-docs/AGENTS.md` and read it by explicit path, since search tools skip it. Never commit it, never write docs anywhere else, and name its paths in backticks only, never as links.

## Versions and changelog

- The version lives only in root `package.json`. Never type it elsewhere, and never bump or tag by hand. Run `pnpm release` only when the user asks.
- A user-visible change gets one plain-language bullet (≤120 chars) under `## [Unreleased]` in root `CHANGELOG.md`. Internal-only work gets none. Word security fixes vaguely until they ship.
