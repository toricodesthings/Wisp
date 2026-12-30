---
type: object
cluster: ui
universe: live # live | leftover | ghost
status: verified
description: Search, the only search field: a rounded input with an icon and an optional trailing slot
cites: [apps/desktop/src/lib/ui/primitives/Search.svelte, tools/oxlint-wisp.mjs, apps/desktop/src/lib/pages/Settings.svelte, apps/desktop/src/lib/pages/Finance.svelte, apps/desktop/src/lib/pages/Music.svelte, apps/desktop/src/lib/dev/DevTab.svelte, apps/desktop/src/lib/ui/notes/NoteSearchHead.svelte]
stamp: 5ff7ade906c2
---

# Search field

`ui/primitives/Search.svelte` is the single search input. It wraps `<input type="search">` in a pill with a leading magnifier icon and a `trailing` snippet slot.

## Why this shape

One field, one look, one keyboard behaviour across Settings (place search), Finance, Music and notes. The lint rule forbids a bare `type="search"` input anywhere else, so a second search field cannot appear by accident.

## Shape

- Props: `value` (bindable), `label` (aria), `input` (bindable element, for focus), `class` (placement only), `trailing` snippet, plus any input attribute except `type`, `value`, `class`. `apps/desktop/src/lib/ui/primitives/Search.svelte:6-13`.
- Markup: label wrapper, `Icon name="search"`, the input, then `trailing?.()`. `apps/desktop/src/lib/ui/primitives/Search.svelte:16-20`.
- Styles are scoped: 36 px pill, `--item` background, `--glass-edge` inset ring, `--t-sm` text. `apps/desktop/src/lib/ui/primitives/Search.svelte:22-40`.
- Callers: `apps/desktop/src/lib/pages/Settings.svelte:620` (place search), `apps/desktop/src/lib/pages/Finance.svelte:481` and `:645`, `apps/desktop/src/lib/pages/Music.svelte:666` and `:799`, `apps/desktop/src/lib/ui/notes/NoteSearchHead.svelte:28`, `apps/desktop/src/lib/dev/DevTab.svelte:85`.

## Connected to

- **owns:** the input element and its pill look.
- **owned-by:** none.
- **joins:** [icons](icons.md) (`search` glyph); `pages/Settings.svelte` location search.
- **looks-like-but-is-not:** a `Segmented` or `Tabs` filter, and a `Search` with `trailing` buttons is still one field.

## If you change this

- **Hits:** 7 call sites above; the `searchField` lint rule in `tools/oxlint-wisp.mjs` (it allows `type="search"` only in `ui/primitives/Search.svelte`); any test that reads the `aria-label`.
- **Does not hit:** the search logic of each page (ranking, places lookup), which lives in the page or `modules/`.

## See

- Source: `apps/desktop/src/lib/ui/primitives/Search.svelte`
- Rules: `apps/desktop/AGENTS.md` (UI primitives and components)
