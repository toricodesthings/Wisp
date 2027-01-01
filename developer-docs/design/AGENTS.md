# developer-docs/design — mascot and wireframe staging

Every design change starts here; only the user approves. Mascot, logo and wireframe work each sit under `<subject>/{drafts,final,archive}/`; wireframe options run the real app through `wireframes/app-kit/`.

## Inputs

- Load: `../../MANIFESTO.md`, and `../MASCOT.md` for mascot work.
- Skip: `*/archive/`, and other subjects' folders.

## Process

Follow the stage rules, then the section for your subject.

- **Stages:** `drafts/` (in review) → `final/` (approved) → `archive/` (lost or superseded). Move folders between stages; never delete one or edit `archive/`.
- **Numbers:** draft numbers never repeat (`max(drafts/, archive/) + 1`). Mascot finals count separately; `mascot/final/rig.md` opens with `final NN (draft MM)`.
- **Isolation:** mascot folders load only their own files. A draft option loads only its own files and `app-kit/`. Wireframes made before `app-kit/` load the frozen `app-kit/legacy/` and `mascot/final/rig.js`: don't build new ones on it.

## Outputs

- Numbered drafts, and approved work under `final/`.

## Check

The user picks the winner; nothing moves to `final/` without that.

## Mascot

- **New draft:** copy `mascot/final/` to `mascot/drafts/draft-NN/` and add `mascot/final/rig.js` as `baseline.js`.
- **Approved:** move `mascot/final/` → `mascot/archive/final-NN/` and draft → `mascot/final/`. Update `../MASCOT.md`, port the change to `../../apps/desktop/src/lib/mascot/rig.ts` so both render the same SVG, and run `node developer-docs/design/mascot/final/export.mjs all`.
- **Invisible fixes:** apply directly to `mascot/final/rig.js` and `../../apps/desktop/src/lib/mascot/rig.ts`.

## Wireframes

- Every new user-visible feature needs at least **3** distinct options in `wireframes/drafts/<feature>/NN-<name>/` before any plan.
- **Single-active rule:** at most **one** entry in `SETS` (`wireframes/index.html`) may have `status: "review"` or `"dev"`; all others must be `"archive"`.
- **`SETS` fields** in `wireframes/index.html`:
  - `id`, `title`, `version`, `note` (optional one-liner), `feature`, `options` (`NN-<name>` array), `shots` (PNG basenames without `.png`)
  - `page`: nav bucket (new values auto-appear in top nav)
  - `status`: `"review"` | `"dev"` | `"archive"`
  - `archiveReason`: required when `status` is `"archive"`
  - `stage`: `"drafts"` | `"final"` | `"archive"` (check links in `../updates/` and `../archive/` before moving)

### Lifecycle

1. Create `wireframes/drafts/<feature>/NN-<name>/` folders.
2. Each option is `index.html` (copy `app-kit/option.html`) plus an `option.css` holding only the delta over the app's stylesheet.
   - Serve: `pnpm --filter @wisp/desktop exec vite -c ../../developer-docs/design/wireframes/app-kit/vite.config.mjs` (port 1430).
   - Capture: `?page=<shelf id>`, `?open=0`, `?still` and `?bare`.
   - `app-kit/catalogue.html` shows every shared piece, and `apps/desktop/tests/e2e/app-kit.test.ts` keeps the kit honest.
3. Prepend the set to `SETS` in `wireframes/index.html` with `status: "review"` and `stage: "drafts"`; set any prior active set to `"archive"` with an `archiveReason`. Ask the user to pick.
4. On approval: move winner → `wireframes/final/<feature>/`, losers → `wireframes/archive/<feature>/`, update `stage`/`options`, and set `status: "dev"`.
5. On ship (or when superseded): set `status: "archive"` with `archiveReason`, and move stale finals to `wireframes/archive/<feature>/`.
