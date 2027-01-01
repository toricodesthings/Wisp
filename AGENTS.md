# Wisp — repo rules for agents

Windows desktop island companion (Tauri v2, Rust, Svelte 5) for desktop enthusiasts and overloaded users. `MANIFESTO.md` holds the app's core vision; when a request works against it, name the line and stop.

## Where to go

| Task | Read first |
| --- | --- |
| Desktop UI (Svelte, pages, island) | `apps/desktop/AGENTS.md` |
| Rust backend (window, tray, sensors) | `apps/desktop/src-tauri/AGENTS.md` |
| Mascot | `apps/desktop/src/lib/mascot/AGENTS.md`, `developer-docs/MASCOT.md` |
| Website | `apps/landing/AGENTS.md` |
| Plans, design, releasing | `developer-docs/AGENTS.md` |

## Terms

- Island = `Island` (_Avoid_: widget, bar, overlay). The top-of-screen companion window (`apps/desktop/src/lib/island/`).
- Rest / Glance / Peek / Open = `Island` (`rest` | `glance` | `peek` | `open`) (_Avoid_: notch, collapsed, notification, popup, expanded). The four island states (`apps/desktop/src/lib/island/state.ts`).
- Notice = `Notice` (_Avoid_: toast, alert). One Windows notification (`apps/desktop/src/lib/modules/notices.ts`).
- Centre = `notifications` page (_Avoid_: inbox, tray). The list behind the bell (`apps/desktop/src/lib/pages/Notifications.svelte`).
- Shelf = `Tabs` (_Avoid_: navbar, toolbar, sidebar). The page navigation strip in Open state (`apps/desktop/src/lib/ui/Tabs.svelte`).
- Profile = `profile` page (_Avoid_: account page, avatar). The Mistwood account sheet (`apps/desktop/src/lib/pages/Profile.svelte`).
- Wisp = `Mascot` (_Avoid_: avatar, pet, bot, status light). The companion eyes rig (`apps/desktop/src/lib/mascot/`).
- Horizon / Vertical = `layout` (`horizon` | `vertical`) (_Avoid_: compact, wide, narrow, mini). The two Open-state layouts (`apps/desktop/src/lib/settings.ts`).

## Principles

- **Cadence sibling:** match Cadence's visual and layout language (`../Cadence/apps/frontend` for reference); never import from it.
- **Build once:** one primitive per shared look or behaviour; add a prop rather than copy, restyle, or import headless bases outside `primitives/`.
- **Repo lint first:** add deterministic Svelte markup, `<style>`, and script rules to `tools/oxlint-wisp.mjs` with a failing case in `apps/desktop/tests/fixtures/lint-bad.svelte`.

## Gotchas

- **WSL only:** `C:\dev\Wisp` (`/mnt/c/dev/Wisp`, override `WISP_WINDOWS_DIR`) is a build mirror used by `windows.mjs`; never edit it.
- **WSL Windows interop:** run native Windows `cargo.exe`/`powershell.exe` from `/mnt/c` with `</dev/null` (a WSL ext4 CWD hangs `cargo.exe`), pass `--manifest-path "$(wslpath -w apps/desktop/src-tauri/Cargo.toml)"`, and set `WSLENV=CARGO_TARGET_DIR CARGO_TARGET_DIR='C:\dev\wisp-target'` so Cargo builds straight onto NTFS without mirroring.
- **PawnIO:** `apps/desktop/scripts/fetch-pawnio.mjs` fetches pinned binaries into `src-tauri/resources/pawnio/` with SHA-256 checks; bump pins and `THIRD_PARTY_NOTICES.md` together.
- **Version sync:** `apps/desktop/scripts/sync-version.mjs` syncs the root version into desktop files; `apps/desktop/release-info.ts` reads `__WISP_VERSION__` and requires a matching `CHANGELOG.md` heading.

## Commands and gates

- Dev: `pnpm dev:windows` (Windows mirror + HMR), `pnpm sync:windows` (one-shot mirror), `pnpm dev:desktop`, `pnpm dev:preview` (`127.0.0.1:1420`).
- Gates: `pnpm typecheck`, `pnpm lint`, `pnpm test`, `pnpm --filter @wisp/desktop test:coverage` (CI, 95% floor), `pnpm lint:rust` (after Rust changes), and `tori-repo`'s `scan.mjs --fail-on major` (after agent-file or structure changes). Format with `pnpm format`.
- Version lives in root `package.json`; release only when asked with `pnpm release`.

## Working rules

- **Autonomy:** decide, act, and report it as `Assumed: …`; needless questions tire people. Ask once, only before deploying, publishing, spending, messaging outsiders, loosening permissions or losing what git can't restore, or when no source settles product direction. One yes covers the job.
- **Smallest change:** reuse the repo, then the platform, then an installed dependency; write new code last, because one person maintains it. Never cut validation, error handling, security or accessibility.
- **Commits:** commit each concern alone; undo with `git revert` or a new commit. `.claude/settings.json` denies force-push and discarding uncommitted work.
- **Proof:** prove each change works: a deterministic test where one gives a clear yes or no (reuse one, or add it in `<area>/tests/`, mirroring the source), else real-surface output. Trivial changes need none; a fresh reviewer judges design work.
- **Outside facts:** check library and platform behavior in the installed version's docs or source before coding on it, because training data is older than the lockfile.
- **Gates:** fix lint, `jscpd` and complexity failures by splitting or extracting code; thresholds only ever go down.
- **Comments:** let types and contracts explain the code. Comment only an unchangeable external constraint, a legal header, or `shortcut: <limit>, <when to upgrade>`; encode internal rules in types, tests or lint.
- **Report:** end with one or two lines: what you assumed, skipped or couldn't check, and any user risk.

## Agent files and docs

- **Waterfall:** before editing a file, read every `AGENTS.md` from the root down to its folder, because not every agent loads them all.
- **Truth:** `AGENTS.md` describes the code now. Take rules from it, never from `README.md`; never link them. Edit a README only when asked or when your change makes a line wrong.
- **Pointers:** each `AGENTS.md` has a `CLAUDE.md` holding `@AGENTS.md`; below the root, also a `.agents/rules/` file.
- **Edits:** fix any `AGENTS.md` line your change makes wrong, in that change. History and plans go in `CHANGELOG.md` and `developer-docs/`.
- **Docs:** `developer-docs/` is committed except plans and logs (`updates/`, `archive/`, `trails/`): open by path, never link.

## Versions and changelog

- **Version:** lives in the file named under Commands and gates. Change or tag it only with the release command, when asked.
- **Changelog:** one plain bullet (≤ 120 chars) under `## [Unreleased]` in root `CHANGELOG.md` per user-visible change; none for internal work, and security fixes stay vague until shipped.
