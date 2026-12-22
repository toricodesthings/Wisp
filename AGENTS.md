# Wisp — repo rules for agents

Windows desktop island companion (Tauri v2, Rust, Svelte 5) for desktop enthusiasts and overloaded users. `developer-docs/MANIFESTO.md` holds binding golden rules; read it before breaking or user-visible changes, and stop to name the rule if a request conflicts.

## Where to go

| Task | Read first |
| --- | --- |
| Desktop UI (Svelte, pages, island) | `apps/desktop/AGENTS.md` |
| Rust backend (window, tray, sensors) | `apps/desktop/src-tauri/AGENTS.md` |
| Mascot | `apps/desktop/src/lib/mascot/AGENTS.md`, `developer-docs/MASCOT.md` |
| Website | `apps/landing/AGENTS.md` |
| Plans, design, changelog, releasing | `developer-docs/AGENTS.md` |
| Blast radius (code map) | `developer-docs/map/AGENTS.md` |

## Terms

- Island = `Island` (_Avoid_: widget, bar, overlay). The top-of-screen companion window (`apps/desktop/src/lib/island/`).
- Rest / Glance / Peek / Open = `Island` (`rest` | `glance` | `peek` | `open`) (_Avoid_: notch, collapsed, notification, popup, expanded). The four island states (`apps/desktop/src/lib/island/state.ts`).
- Shelf = `Tabs` (_Avoid_: navbar, toolbar, sidebar). The page navigation strip in Open state (`apps/desktop/src/lib/ui/Tabs.svelte`).
- Wisp = `Mascot` (_Avoid_: avatar, pet, bot, status light). The companion eyes rig (`apps/desktop/src/lib/mascot/`).
- Horizon / Vertical = `layout` (`horizon` | `vertical`) (_Avoid_: compact, wide, narrow, mini). The two Open-state layouts (`apps/desktop/src/lib/settings.ts`).

## Principles

- Load `tori-design` for UI and motion, `tauri-v2` for window, IPC, and capabilities, and `svelte5-best-practices` for components.
- Wisp is Cadence's sibling: reuse Outfit display, Sora text, rounding, and layout language. Read `../Cadence/apps/frontend` when unsure; never import from it.
- Add deterministic Svelte markup, `<style>`, and script rules to `tools/oxlint-wisp.mjs` with a failing case in `apps/desktop/tests/fixtures/lint-bad.svelte`.

## Gotchas

- **WSL only:** `C:\dev\Wisp` (`/mnt/c/dev/Wisp`, override `WISP_WINDOWS_DIR`) is a build mirror; never edit it.
- **PawnIO:** `apps/desktop/scripts/fetch-pawnio.mjs` fetches pinned binaries into `src-tauri/resources/pawnio/` with SHA-256 checks; bump pins and `THIRD_PARTY_NOTICES.md` together.
- **Version sync:** `apps/desktop/scripts/sync-version.mjs` syncs the root version into desktop files; `apps/desktop/release-info.ts` reads `__WISP_VERSION__` and requires a matching `CHANGELOG.md` heading.
- **Plugin skills:** `tori-design`, `tori-design-review`, `tori-repo`, `tori-repo-review`, and `tori-agents-writing` symlink to `../Toris Design`; edit them only there.

## Commands and gates

- Dev: `pnpm dev:windows` (Windows mirror + HMR), `pnpm sync:windows` (one-shot mirror), `pnpm dev:desktop`, `pnpm dev:preview` (`127.0.0.1:1420`).
- Gates: `pnpm typecheck`, `pnpm lint` (oxlint, oxfmt, jscpd zero-clone), `pnpm test` (JS + Rust), and `pnpm lint:rust` after Rust changes. `pnpm format` formats JS and Rust.
- Version lives in root `package.json`; release only when asked with `pnpm release`.

## Before planning, coding or fixing

- **Autonomy:** decide, act, and report it as `Assumed: …`; needless questions tire people. Ask once, only before deploying, publishing, spending, messaging outsiders, loosening permissions or losing what git can't restore, or when no source settles product direction. One yes covers the job.
- **Think first:** trace flow and state assumptions; ask only if blocked before planning, and record non-blocking assumptions as `Assumed: …`, never open questions.
- **Simplest thing:** order `skip (name extras) → existing → platform → dep → minimal code`; add no dep for a few lines or speculative wrappers/configs; delete over add; keep existing layers.
- **Surgical:** trace every change (tests, changelog, `AGENTS.md`) to the request; update all callers, fixtures, configs, exports; preserve validation and error handling.
- **Commits:** commit per concern as you work (fix, feature, refactor, docs separate; note if tangled). Undo via `git revert` or new commit, never amend/reset/rebase/force-push; push after review.
- **Verifiable:** on bugs, grep callers, write failing test first, fix shared root cause. Test non-trivial logic in `<area>/tests/` mirroring source, never beside it.
- **Outside facts:** check library and platform behavior in the installed version's docs or source before coding on it, because training data is older than the lockfile.
- **Never cut:** trust-boundary validation, data-loss error handling, security, accessibility.
- **Build once:** one primitive per shared look or behaviour; components compose it. Add a prop rather than copy, restyle, rebuild or import headless bases outside `primitives/`.
- **One job:** max two goals per function (`complexity ≤ 10`, `depth ≤ 3`, `params ≤ 7`); split by goal, never raise limits or disable lint.
- **Deterministic first:** put checkable rules in lint or failing-fixture tests (`AGENTS.md` holds the rest). Keep `jscpd` ≤ 0.7% via extraction, never raising threshold; gates outrank review.
- **Comments:** omit by default; one line only for non-obvious *why*, never restating code, history or rules. Mark shortcuts `shortcut: <limit>, <when to upgrade>`.
- **Report:** end with 1–2 lines: skipped/unchecked items and user risks.

## Agent files and docs

- **Skills:** load `tori-repo` before structural, function, primitive, lint or doc moves; `tori-agents-writing` before writing or editing agent files, docs, READMEs, skills, plans, PRs or prompts; `tori-design` before UI edits. Run `tori-design-review` and `tori-repo-review` only when asked.
- **Truth vs humans:** `AGENTS.md` is agent truth; `README.md` is for humans. Skip reading READMEs, keep them unlinked, and edit them only when asked or when lines turn wrong.
- **Pointers:** place `CLAUDE.md` (`@AGENTS.md`) beside every `AGENTS.md`; keep content in `AGENTS.md`.
- **Waterfall:** read root-to-target `AGENTS.md`. State current code only (edit in place, zero history/plans); keep each fact once in its nearest `AGENTS.md`.
- **Private docs:** `developer-docs/` (git-ignored, never committed) holds all docs. Open `developer-docs/AGENTS.md` by explicit path (search skips it), cite paths in backticks only (never links), and keep docs out of other folders.

## Versions and changelog

- **Version:** keep in the one file under Commands and gates; never copy it, and update or tag only via the release command when asked.
- **Changelog:** one plain bullet (≤ 120 chars) under `## [Unreleased]` in root `CHANGELOG.md` per user-visible change (internal work gets none; word security fixes vaguely until shipped).
