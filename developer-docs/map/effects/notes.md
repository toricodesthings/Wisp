# Notes — what a change hits

Open the card in the right column before changing a notes file. Each card's Hits list is first-order.

| If you change | Open these cards | First-order hits |
| --- | --- | --- |
| On-disk file names, `index.json` shape, or the atomic write | [notes-file-store](../objects/notes/notes-file-store.md), [notes-index-file](../objects/notes/notes-index-file.md) | `notes.rs` `write_atomic`, `rebuild_index`, `reconcile`; `notes.ts` `parseIndex`; existing user notes on disk |
| Command or argument names (`note_save`, `notes_search`, `export_note`, ...) | [notes-backend](../objects/notes/notes-backend.md), [notes-file-store](../objects/notes/notes-file-store.md), [notes-export](../objects/notes/notes-export.md) | `platform/notes.ts`; `lib.rs` registrations |
| Note body node names or the ProseDoc shape | [notes-note-doc](../objects/notes/notes-note-doc.md), [notes-editor](../objects/notes/notes-editor.md), [notes-text-serializer](../objects/notes/notes-text-serializer.md) | saved bodies; `notes.rs` `plain`, `derive_meta`; `noteText.ts`; `noteExport.ts` |
| Title or snippet rules | [notes-note-doc](../objects/notes/notes-note-doc.md), [notes-file-store](../objects/notes/notes-file-store.md) | `notes.ts` `titleOf`/`snippetOf` and `notes.rs` `derive_meta` must agree; `notesFixtures.ts` |
| Saver debounce, gap or durable interval | [notes-saver](../objects/notes/notes-saver.md), [notes-engine](../objects/notes/notes-engine.md) | `saver.ts`; `tests/unit/lib/modules/saver.test.ts`; `tests/integration/lib/modules/notesEngine.test.ts` |
| Delete, undo or the 15 s window | [notes-engine](../objects/notes/notes-engine.md), [notes-page](../objects/notes/notes-page.md) | `notesEngine.ts` `remove`, `undo`, `commitPendingDelete`; `tests/integration/lib/modules/notesEngine.test.ts` |
| Flush points (unmount, hidden page, Escape, Ctrl+S, blur) | [notes-page](../objects/notes/notes-page.md), [notes-engine](../objects/notes/notes-engine.md) | `Notes.svelte` lifecycle; `NoteEditor.svelte` teardown |
| Search (debounce, scan, filter) | [notes-engine](../objects/notes/notes-engine.md), [notes-collection](../objects/notes/notes-collection.md), [notes-file-store](../objects/notes/notes-file-store.md) | `notes.rs` `search`; `notesView.ts` `filterNotes`; `tests/integration/lib/modules/notesEngine.test.ts` |
| Editor extensions, shortcuts or the format toolbar | [notes-editor](../objects/notes/notes-editor.md) | `NoteEditor.svelte`; `editorTypes.ts`; `FormatBar.svelte`; `tests/e2e/notes-bundle.test.ts` |
| Export formats, docx mapping, PDF rendering or its CSP | [notes-export](../objects/notes/notes-export.md) | `export.rs`; `docx.rs`; `pdf.rs`; `tests/unit/lib/modules/noteExport.test.ts` |
| Copy to clipboard or the HTML escaping | [notes-export](../objects/notes/notes-export.md), [notes-text-serializer](../objects/notes/notes-text-serializer.md) | `noteExport.ts` `copyAs`, `docToHtml`; `tests/unit/lib/modules/noteExport.test.ts` |
| List view rules, ink filter, highlights, to-do preview | [notes-collection](../objects/notes/notes-collection.md) | `notesView.ts`; `tests/unit/lib/modules/notesView.test.ts`; `NoteShelf.svelte`, `NoteBoard.svelte` |
| Grid keyboard (arrows, Alt+arrow, Enter, Delete) | [notes-collection](../objects/notes/notes-collection.md), [notes-engine](../objects/notes/notes-engine.md) | `noteCollection.ts` `handleNoteKey` |
| Browser-preview seed or its localStorage keys | [notes-fixtures](../objects/notes/notes-fixtures.md), [notes-backend](../objects/notes/notes-backend.md) | `notesFixtures.ts`; `platform/notes.ts` (`ensurePreviewSeed`) |
| `hold.ts` attachment | [notes-page](../objects/notes/notes-page.md) | `ui/Tabs.svelte` also uses it; it is not notes-only |
| Quit or tray quit while a note is writing | [notes-file-store](../objects/notes/notes-file-store.md) | `controls.rs` `quit`, tray quit; `notes.rs` `wait_idle` |
