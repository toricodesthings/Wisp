# developer-docs — docs, plans, and releasing

Committed docs, except `updates/` plans, `archive/`, `trails/` run logs and design screenshots (`design/**/*.png`), which stay local; `README.md` here is for humans only.

## Where to go

| If | Open |
| --- | --- |
| User-visible or breaking change | `../MANIFESTO.md` (binding) |
| Mascot character, expressions, or eye rig | `MASCOT.md` |
| Writing or shipping a plan | `updates/AGENTS.md` |
| Design iterations (wireframes, mascot, logo) | `design/AGENTS.md` |
| Blast radius across the repo | `map/AGENTS.md` |
| Blank starters | `_templates/` |

## Changelog bump rules

Use the `[Unreleased]` section in root `CHANGELOG.md` to determine the next bump (`Major` = breaking change; internal-only work gets no bullet):

| Section | Meaning | Next bump |
| --- | --- | --- |
| Added / Removed | Feature appears or goes away | minor |
| Changed | Feature works differently | minor, or patch if small |
| Fixed | Bugs, polish, dependency upgrades | patch |

## Releasing (only when the user asks)

1. Put a one-line release summary under `## [Unreleased]` in root `CHANGELOG.md`.
2. Ensure the working tree is clean on `main`.
3. Run `pnpm release` (or `minor` / `patch` / `major`); try `--dry-run` first. It bumps root `package.json`, stamps the changelog, syncs desktop versions, commits, tags, and pushes.
4. The `v*` tag runs `.github/workflows/release.yml`: Windows NSIS and Linux AppImage, published once both are attached. It needs the `TAURI_SIGNING_PRIVATE_KEY` repo secret (local copy `~/.tauri/wisp.key`, no password; losing it strands installed copies).
5. Ship the active plan per `updates/AGENTS.md`.

## Checks

- `python3 -I <tori-repo>/scripts/links.py developer-docs --skip archive` (`<tori-repo>` = the installed plugin skill folder): verifies all internal links resolve.
