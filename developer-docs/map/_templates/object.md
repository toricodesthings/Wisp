---
type: object
cluster: {cluster}
universe: live # live | leftover | ghost
status: draft # draft -> verified (set only by stale.py --stamp) -> stale
description: {one line, under 100 chars, shown in _index.md}
cites: [{repo/relative/path.ts}, {repo/relative/other.rs}]
---

# {Name}

{One sentence. If the product word and the file/type name differ, say both.}

## Why this shape

{The load-bearing why, not a field tour. 1–3 sentences.}

## Shape

- {key symbols, constraints, owning files: each with `path:line`}

## Connected to

- **owns:** {cards this one contains, as relative links}
- **owned-by:**
- **joins:** {cards it talks to across a boundary, e.g. Tauri command or event}
- **looks-like-but-is-not:** {the near-miss an editor would confuse it with}

## If you change this

- **Hits:** {first-order only: files, tests, cards that must change with it}
- **Does not hit:** {the obvious next thing that is the wrong one}

## See

- Source: `{path}`
- Rules: `{nearest AGENTS.md}`
