# Wisp — Repo Rules for Agents

## Versions and changelog

- The version lives only in root `package.json`; never type it elsewhere. Never bump or tag by hand. Run `pnpm release` only when the user asks.
- A user-visible change gets one plain-language bullet (≤120 chars) under `## [Unreleased]` in root `CHANGELOG.md`. Internal-only work gets none.

## `developer-docs/`

- `README.md` (start here), `updates/` (plans in flight), `archive/` (shipped plans, frozen).
- **Every plan goes to `developer-docs/updates/X.Y.Z.md`** (the target version, from `TEMPLATE.md`), automatically, without being asked. One file per update; audits and follow-ups are sections in it.
- Plans are implementation-ready unless the user says otherwise: decisions made, no open questions, each step names files, symbols, the exact change and its test. Another agent must be able to build it cold.
