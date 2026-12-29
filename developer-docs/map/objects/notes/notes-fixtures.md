---
type: object
cluster: notes
universe: live # live | leftover | ghost
status: verified
description: notesFixtures.ts: seeded sample notes for the browser preview, loaded only through __WISP_PREVIEW__
cites: [apps/desktop/src/lib/modules/notesFixtures.ts, apps/desktop/src/lib/platform/notes.ts, apps/desktop/src/globals.d.ts, apps/desktop/src/lib/modules/notes.ts]
stamp: 1a69c7740123
---

# Notes fixtures

`buildSeededNotes` returns a sample index and sample bodies for the browser preview. The preview is the UI running in a browser at `127.0.0.1:1420` with no Tauri backend.

## Why this shape

The preview needs notes to look at, and the seed is written into `localStorage` once, so a user's own preview edits are not overwritten. The fixture module is imported only inside the preview branch, so Tauri builds do not carry it.

## Shape

- `buildSeededNotes(now)` builds fixed notes with fixed UUIDs such as `11111111-1111-4111-8111-111111111101` (`apps/desktop/src/lib/modules/notesFixtures.ts:20`, `:32`), with times relative to `now`.
- The index entries take title and snippet from the same helpers as the app: `titleOf` and `snippetOf` (`apps/desktop/src/lib/modules/notesFixtures.ts:188-189`), see [notes-note-doc](notes-note-doc.md).
- `ensurePreviewSeed` (`apps/desktop/src/lib/platform/notes.ts:27-37`) runs only when `__WISP_PREVIEW__` is true, the app is not in Tauri, and neither `wisp.notes.seeded` nor `wisp.notes.index` is set (`apps/desktop/src/lib/platform/notes.ts:28-29`). It then dynamically imports this module (`:30`).
- `__WISP_PREVIEW__` is declared in `apps/desktop/src/globals.d.ts:2`.
- No test imports `notesFixtures.ts`; the Tauri build is checked only by `apps/desktop/tests/e2e/dev-bundle.test.ts:43` (entry chunk size and page chunks, notes not named).

## Connected to

- **owns:** the sample content.
- **owned-by:** none.
- **joins:** [notes-backend](notes-backend.md) (seeds its localStorage keys); [notes-index-file](notes-index-file.md) (same shape).
- **looks-like-but-is-not:** `systemFixtures.ts`, `financeFixtures.ts` in other clusters use the same mechanism for other modules; they are not notes.

## If you change this

- **Hits:** `notesFixtures.ts`; `platform/notes.ts` `ensurePreviewSeed` (the key names and seed flag); [notes-note-doc](notes-note-doc.md) if the title rules change, because the seed uses them.
- **Does not hit:** real notes. The seed is never written to the Tauri store.

## See

- Source: `apps/desktop/src/lib/modules/notesFixtures.ts`
- Rules: `apps/desktop/AGENTS.md` (the `__WISP_PREVIEW__` fixtures rule)
