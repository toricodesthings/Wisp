# Update X.Y.Z — <short name>

**Status:** planned | in progress | shipped YYYY-MM-DD
**Type:** patch | minor | major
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
- [ ] The test that proves it (path under the app's `tests/` or `packages/tests/`)
- [ ] Any `AGENTS.md` line it makes wrong

## Verify
Commands to run and what a pass looks like.

## Notes
Audits, findings and follow-ups as dated sections. Don't create new files.

## Ship checklist
- [ ] Release title + user-facing bullets under `## [Unreleased]` in root `CHANGELOG.md`
- [ ] Affected `AGENTS.md` lines edited, not appended
- [ ] `pnpm release` (only when the user asks)
- [ ] This file moved to `developer-docs/archive/X.Y.Z/`
