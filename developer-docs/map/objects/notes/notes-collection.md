---
type: object
cluster: notes
universe: live # live | leftover | ghost
status: verified
description: Note list logic: view choice, ink and search filter, ink counts, highlights, to-do preview, grid keys
cites: [apps/desktop/src/lib/modules/notesView.ts, apps/desktop/src/lib/ui/notes/noteCollection.ts, apps/desktop/src/lib/modules/notes.svelte.ts, apps/desktop/src/lib/ui/notes/NoteShelf.svelte, apps/desktop/src/lib/ui/notes/NoteBoard.svelte, apps/desktop/src/lib/ui/notes/NoteSticky.svelte, apps/desktop/src/lib/ui/notes/NoteSlip.svelte, apps/desktop/src/lib/ui/notes/NoteCardHead.svelte, apps/desktop/tests/unit/lib/modules/notesView.test.ts]
stamp: 0fabb3700344
---

# Note collection

The pure rules that decide what the notes list shows, plus the grid keyboard handler shared by the shelf and the board. The components (`NoteShelf`, `NoteBoard`, `NoteSlip`, `NoteSticky`, `NoteCardHead`) only draw what these return.

## Why this shape

Filtering and view choice are plain functions, so the list rules are tested without rendering. `viewOf` decides the three views (desk, closed, board) from the shelf setting, the note count and the board flag.

## Shape

- `viewOf` (`apps/desktop/src/lib/modules/notesView.ts:20-24`): board wins when there are notes; zero notes is closed; otherwise desk when the shelf is on. The store wraps it with `settings.notesShelf` (`apps/desktop/src/lib/modules/notes.svelte.ts:65-71`).
- `filterNotes` (`apps/desktop/src/lib/modules/notesView.ts:3-16`): ink filter first, then `ordered` (pinned first), then a query matched against title, snippet, or a search hit id from Rust.
- `inkCounts` (`apps/desktop/src/lib/modules/notesView.ts:26-39`) and `filterHeader` (`apps/desktop/src/lib/modules/notesView.ts:41-45`) feed the ink filter and its header line, which uses custom ink names.
- `highlightSegments` (`apps/desktop/src/lib/modules/notesView.ts:49-67`) splits text into hit and non-hit parts, case-insensitively, with no HTML.
- `todoPreview` (`apps/desktop/src/lib/modules/notesView.ts:76-96`) collects up to `max` task items, default 5; `NoteSticky` passes 5 (`apps/desktop/src/lib/ui/notes/NoteSticky.svelte:26`).
- `handleNoteKey` (`apps/desktop/src/lib/ui/notes/noteCollection.ts:60-75`): arrow keys move focus, wrapping in one-column mode (`:62-67`); Alt+arrow reorders through `onmove` (`:49-56`); Enter opens and Space opens in grid mode (`:68-70`); Delete calls `ondelete` (`:71-74`), which is a soft delete with undo (see [notes-engine](notes-engine.md)).
- Callers: `apps/desktop/src/lib/ui/notes/NoteShelf.svelte` and `NoteBoard.svelte` call `handleNoteKey` at `:62` (imported at `:10`); both call `filterNotes` at `:40` (imported at `:3`); `NoteSlip.svelte:3` and `NoteCardHead.svelte:3` use `highlightSegments`; `NoteSticky.svelte:26` uses `todoPreview`.
- Gesture helpers come from `ui/primitives` (`gridArrowDelta` in `apps/desktop/src/lib/ui/notes/noteCollection.ts:3`).

## Connected to

- **owns:** list rules and key mapping.
- **owned-by:** [notes-page](notes-page.md) renders the components.
- **joins:** [notes-engine](notes-engine.md) (`notes.view`, `hits`, `inkFilter`, `move`, `remove`); [notes-index-file](notes-index-file.md) (the `notes` order and inks).
- **looks-like-but-is-not:** `settings.notesShelf` (`ui/settings-store`) is the on/off setting; this card only reads it.

## If you change this

- **Hits:** `notesView.ts`; `noteCollection.ts`; `apps/desktop/tests/unit/lib/modules/notesView.test.ts` (lines 6, 14, 27, 41); `NoteShelf.svelte`, `NoteBoard.svelte`, `NoteSticky.svelte`; [notes-engine](notes-engine.md) if key actions change.
- **Does not hit:** the saver or the Rust search. Search results arrive as ids and snippets; this card only filters them.

## See

- Source: `apps/desktop/src/lib/modules/notesView.ts`, `apps/desktop/src/lib/ui/notes/noteCollection.ts`
- Rules: `apps/desktop/AGENTS.md`
