# Map schema — closed types and fields

## Node types

| type | Folder | What |
| --- | --- | --- |
| object | `objects/<cluster>/<slug>.md` | a noun: a module, store, component family, service, file format |
| process | `processes/<slug>.md` | a verb: a movement that actually runs across several objects |

No other types. `effects/AGENTS.md` is a catalog, not a node.

## Clusters

`island`, `ui`, `music`, `world` (weather, location, clock, timers, finance), `machine` (system, network, speedtest, sensors), `notes`, `mascot`, `platform` (logging, http, backdrop, settings, build and release, lint, preview fixtures).

## Fields

- `universe`: `live` (in force), `leftover` (present, no longer the main path), `ghost` (named, not wired: never implement against it).
- `status`: `draft` (written, not stamped), `verified` (set only by `<tori-repo>/scripts/stale.py --stamp` after a check), `stale` (a cited file changed since; re-read the cites before trusting the card).
- `cites`: every source file the card's claims depend on, repo-relative. The stamp hashes exactly these.
- `description`: one line, under 100 chars.

## Naming

Slugs are kebab-case, named for the product noun an editor would search (`island-window`, not `island-rs`). Citations are `path:line`, repo-relative, in backticks; never markdown links to source.
