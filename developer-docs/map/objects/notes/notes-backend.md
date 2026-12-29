---
type: object
cluster: notes
universe: live # live | leftover | ghost
status: verified
description: platform/notes.ts: the one NotesBackend, Tauri invoke or browser-preview localStorage
cites: [apps/desktop/src/lib/platform/notes.ts, apps/desktop/src/lib/modules/noteExport.ts, apps/desktop/src/lib/modules/notesEngine.ts, apps/desktop/src/lib/modules/notes.ts, apps/desktop/src/lib/platform/log.ts, apps/desktop/src/lib/platform/window.ts, apps/desktop/src-tauri/src/notes.rs, apps/desktop/src-tauri/src/export.rs, apps/desktop/tests/integration/lib/modules/notesEngine.test.ts]
stamp: 8836f6dd3906
---

# Notes backend

`notesBackend` (`apps/desktop/src/lib/platform/notes.ts:195-202`) is the only object that calls `invoke` for notes. Every other notes module depends on its `NotesBackend` type. Outside Tauri it stores everything in `localStorage`, so the browser preview runs on the same engine.

## Why this shape

One boundary decides Tauri or preview, so the engine and components never branch on the runtime. Preview seeding is lazy and runs only when `__WISP_PREVIEW__` is set.

## Shape

- Tauri path: `notes_load` (`apps/desktop/src/lib/platform/notes.ts:52`), `note_read` (`:67`), `note_save` (`:84`), `notes_index_save` (`:95`), `note_purge` (`:105`), `notes_search` (`:118`). The body is sent as a JSON string (`:81-84`).
- Error policy differs by call:
  - `loadNotes` rethrows (`:54-57`), so `notes.load` fails visibly.
  - `readNote` logs and rethrows (`:71-72`), so [notes-engine](notes-engine.md) can report it; a missing file reads as empty (`apps/desktop/src-tauri/src/notes.rs:349`).
  - `searchNotes` returns `[]` on error (`:119-122`).
  - `saveNote` and `saveIndex` rethrow, so the saver marks a failure (`:81-95`).
- Preview path: `localStorage` keys `wisp.notes.index` (`:23`), `wisp.notes.body.<id>` (`:25`), `wisp.notes.seeded` (`:24`). `ensurePreviewSeed` loads [notes-fixtures](notes-fixtures.md) once (`:27-37`) and only when `__WISP_PREVIEW__` is true and not in Tauri (`:28`).
- Preview search re-implements the Rust search with `toPlain` and a local `snippetAround` (`:124-137`, `:39-47`).
- `saveNoteAs` and `exportNote` are the export entry points; they are covered in [notes-export](notes-export.md).
- `purgeNote` errors are swallowed by the engine (`apps/desktop/src/lib/modules/notesEngine.ts:246`).

## Connected to

- **owns:** the `NotesBackend` type (`:14-21`), the storage keys above.
- **owned-by:** [notes-engine](notes-engine.md) receives it in its constructor.
- **joins:** [notes-file-store](notes-file-store.md) (command names), [notes-index-file](notes-index-file.md) (`parseIndex`), `platform/log` (`createLogger("notes")`, `:8`), `platform/window` (`watchOutside` around the native dialog, `:185-189`).
- **looks-like-but-is-not:** `platform/notes.ts` is not the note store. It has no state; it is a set of functions.

## If you change this

- **Hits:** the Rust command names and argument keys in `apps/desktop/src-tauri/src/notes.rs` and `apps/desktop/src-tauri/src/export.rs`; `NotesBackend` callers in `apps/desktop/src/lib/modules/notesEngine.ts`; `apps/desktop/tests/integration/lib/modules/notesEngine.test.ts` (its fake backend); the preview keys and `ensurePreviewSeed` (`apps/desktop/src/lib/platform/notes.ts:27-37`).
- **Does not hit:** `noteText.ts`. The preview search calls `toPlain`, but the serializer itself does not know about storage.

## See

- Source: `apps/desktop/src/lib/platform/notes.ts`
- Rules: `apps/desktop/AGENTS.md`
