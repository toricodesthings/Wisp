# developer-docs/map — what each part is and what a change hits

Walkable map of Wisp for agents. Source code is truth; cards cite it and never restate `AGENTS.md` rules.

## Where to go

| If | Open |
| --- | --- |
| Changing shared code and want its blast radius | `effects/AGENTS.md` |
| Understanding one part | `objects/<cluster>/_index.md`, then one card |
| Following a flow across parts | `processes/_index.md` |
| Writing or updating a card | `_meta/schema.md` and the contract below |

Clusters: `island`, `ui`, `music`, `world`, `machine`, `notes`, `mascot`, `platform`.

## Trust

- **`stale` cards:** a cited file changed since the last stamp; re-read its citations before trusting it.
- **`ghost` cards:** named but not wired; never implement against them.
- **Disagreement:** code wins; fix the card.
- **Scope:** never load all of `objects/`; open the index, then only the cards you need.

## Inputs

- Load: `_meta/schema.md`, `_templates/object.md`, `_templates/process.md`, `../../AGENTS.md`.
- Skip: all of `objects/`, and `../updates/` or `../archive/` plans (intent, not live code).

## Process

`<tori-repo>` is the installed plugin skill folder.

1. Copy a template and fill it from source only. Cite every claim as `path:line` (code beats comments when they disagree).
2. **Hits** is first-order only; **Does not hit** names the nearest tempting noun that is unaffected.
3. Rebuild indexes after a batch: `python3 -I <tori-repo>/scripts/index.py developer-docs/map/objects/<cluster> developer-docs/map/processes`.

## Outputs

- Cards and `_index.md` files that cite the current code.

## Check

- Run `python3 -I <tori-repo>/scripts/stale.py` before trusting cards or releasing; re-read stale citations, update the card, verify three `path:line` citations against source, and run `python3 -I <tori-repo>/scripts/stale.py --stamp <card>`.
- `python3 -I <tori-repo>/scripts/links.py developer-docs/map` passes.
