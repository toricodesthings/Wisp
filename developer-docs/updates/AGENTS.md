# developer-docs/updates — plans in flight

Hold one implementation-ready plan (`X.Y.Z.md`) per upcoming release. Save every plan you write here, including plan-mode output.

In a worktree, plans here are links to the main checkout's. Edit the file a link points to, because `sed -i` and `mv` replace links with copies. After creating a plan, run `pnpm link:plans`, which moves it to the main checkout. Ship from there, after the merge.

## Inputs

- Load: `../_templates/update.md`, `../../MANIFESTO.md`, `../../AGENTS.md`, and each touched area `AGENTS.md` listed in root `AGENTS.md`.
- Load (user-visible features): approved wireframe under `../design/wireframes/final/`.
- Skip: `../archive/` (unless continuing a shipped plan) and unrelated plans in this folder.

## Process

1. If `X.Y.Z.md` exists, append audits or follow-ups as dated sections under `## Notes`; never create a second file.
2. Otherwise copy `../_templates/update.md` to `X.Y.Z.md` and fill it.
3. Make every decision (`Assumed: …` for non-blocking choices, zero open questions) and name exact files, symbols, changes, and tests so a cold agent can build it.

## Building

1. Starts once the user approves the plan; a request to plan and build is that approval. Set `status: in progress`.
2. The agent that opens the plan builds every step itself, in order, start to finish, and never hands the build to a subagent, ticking each box as it lands and committing each concern on its own (root `AGENTS.md` **Commits**).
   - Each step leaves the gates passing.
   - Rename in one commit. Use expand–contract (add new → migrate callers → drop old) only when a deployed database, another repo or stored data still reads the old shape, and delete the old shape in the same plan step.
   - A step it cannot finish holds back only the steps that depend on it. Record the reason under `## Notes`, build the rest, and report it.
   - Every other open choice is made without asking and recorded as `Assumed: …` under `## Notes`; refinements come after the build.
3. **Build review.** The builder never reviews its own work: a second agent in a fresh context window always does.
   - It runs before the last Windows pass, and the test copy and its scripts stay until the findings are fixed.
   - A user-visible change is checked in a real browser (`tori-review` `qa` scripts the flows the plan names and explores the UI the diff touches; its `design` playbook looks at visual changes).
   - Every change runs the plan's `## Check` and compares the diff with every step.
   - Findings go under `### YYYY-MM-DD — Build review` and the builder fixes them itself, each in its own commit, then reruns the check that found each one. It dismisses a finding only on output, a plan line or a declared deviation that disproves it, recorded beside the finding; otherwise the finding stays open.

## Outputs

- `X.Y.Z.md` with `status: planned` → `in progress` while building.
- On ship: set `status: shipped YYYY-MM-DD` and move to `../archive/X.Y.Z/X.Y.Z.md`. Only `AGENTS.md` and `CLAUDE.md` stay here when nothing is planned.

## Check

The plan's `## Check` passes and the build review has no open finding. Ask the user first only where root Autonomy says to.
