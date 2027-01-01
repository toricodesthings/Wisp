# developer-docs/updates — plans in flight

Hold one implementation-ready plan (`X.Y.Z.md`) per upcoming release. Save every plan you write here, including plan-mode output.

## Inputs

- Load: `../_templates/update.md`, `../../MANIFESTO.md`, `../../AGENTS.md`, and each touched area `AGENTS.md` listed in root `AGENTS.md`.
- Load (user-visible features): approved wireframe under `../design/wireframes/final/`.
- Skip: `../archive/` (unless continuing a shipped plan) and unrelated plans in this folder.

## Process

1. If `X.Y.Z.md` exists, append audits or follow-ups as dated sections under `## Notes`; never create a second file.
2. Otherwise copy `../_templates/update.md` to `X.Y.Z.md` and fill it.
3. Make every decision (`Assumed: …` for non-blocking choices, zero open questions) and name exact files, symbols, changes, and tests so a cold agent can build it.

## Outputs

- `X.Y.Z.md` with `status: planned` → `in progress` while building.
- On ship: set `status: shipped YYYY-MM-DD` and move to `../archive/X.Y.Z/X.Y.Z.md`. Only `AGENTS.md` and `CLAUDE.md` stay here when nothing is planned.

## Check

The build passes the plan's `## Check` commands. Ask the user first only where root Autonomy says to.
