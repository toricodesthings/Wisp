# Developer docs

This folder holds Wisp's docs: product rules, release plans, design drafts, and the codebase map. It is committed, except release plans, shipped plans, run logs and design screenshots, which stay on your machine.

## What lives here

- **[MANIFESTO.md](../MANIFESTO.md):** Why Wisp exists, how it behaves, and what it will never build.
- **[MASCOT.md](MASCOT.md):** The wisp's character, expressions, and eye rig spec.
- **updates/:** Active release plans (`X.Y.Z.md`). When only `AGENTS.md` and `CLAUDE.md` sit here, no release is queued.
- **archive/:** Shipped plans, frozen by version.
- **design/:** Mascot and wireframe iterations staged from `drafts/` to `final/` and `archive/`. Browse wireframes in [design/wireframes/index.html](design/wireframes/index.html).
- **map/:** Walkable map of modules and cross-file effects.
- **_templates/:** Blank starters for new plans and map cards.

## Releases

When you are ready to ship a release from a clean `main` branch:

1. Add a one-line release summary under `## [Unreleased]` in `CHANGELOG.md`.
2. Preview the bump with `pnpm release --dry-run`, then run `pnpm release` (or pass `patch`, `minor`, or `major`).
3. If you edited doc links here, verify them from the repo root (`<tori-repo>` is the installed skill folder) with `python3 -I <tori-repo>/scripts/links.py developer-docs --skip archive`.
