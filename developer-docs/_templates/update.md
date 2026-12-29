---
version: X.Y.Z
status: planned # planned | in progress | shipped YYYY-MM-DD
type: patch # patch | minor | major
---

# Update X.Y.Z — <short name>

**Release title:** "<one calm sentence a user will read in the changelog>"

## Goal
Why this update exists, in 2–3 sentences.

## Scope
- In:
- Out:

## Decisions
Every choice already made, with its reason. No open questions left for the implementer.

## Plan
One step per commit. Each step names:
- [ ] Files and symbols to change, and the exact change
- [ ] The test that proves it (path under the app's `tests/`)
- [ ] Any `AGENTS.md` line it makes wrong

## Check
Commands to run and what a pass looks like. `pnpm typecheck`, `pnpm lint` and `pnpm test` always; `pnpm lint:rust` after a Rust change.

## Notes
Audits, findings and follow-ups as dated sections. Don't create new files.

## Ship checklist
- [ ] Release title + user-facing bullets under `## [Unreleased]` in root `CHANGELOG.md` (security fixes worded vaguely)
- [ ] Affected `AGENTS.md` lines edited, not appended
- [ ] `python3 -I <tori-repo>/scripts/stale.py`; re-verify and `--stamp` the stale cards this update touched
- [ ] `pnpm release` (only when the user asks)
- [ ] `status: shipped YYYY-MM-DD`, then this file moved to `developer-docs/archive/X.Y.Z/`
