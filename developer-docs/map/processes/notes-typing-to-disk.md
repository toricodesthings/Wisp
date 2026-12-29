---
type: process
status: verified
description: A keystroke in the note editor travels through the saver to an atomic write in notes.rs
consumes: [../objects/notes/notes-editor.md, ../objects/notes/notes-note-doc.md]
produces: [../objects/notes/notes-file-store.md, ../objects/notes/notes-index-file.md]
cites: [apps/desktop/src/lib/ui/notes/NoteEditor.svelte, apps/desktop/src/lib/modules/notesEngine.ts, apps/desktop/src/lib/modules/saver.ts, apps/desktop/src/lib/platform/notes.ts, apps/desktop/src-tauri/src/notes.rs, apps/desktop/tests/unit/lib/modules/saver.test.ts, apps/desktop/tests/integration/lib/modules/notesEngine.test.ts]
stamp: 99bb3af2db3d
---

# Typing to disk

An edit in the editor becomes a file write through one saver per open note, with the index updated on a separate debounce.

## Input → Movement → Output

A TipTap transaction produces new JSON, which the editor passes up as a reader function. The engine's saver takes a snapshot when it writes, and the backend invokes `note_save`, which writes `<id>.json` atomically in Rust. Title and snippet changes also schedule an index save.

## Why this shape

If the saver serialized each keystroke, a slow disk would queue work behind typing. A snapshot taken at write time means the latest text always wins without a queue.

## Steps

1. Editor `onUpdate` calls `onchange(() => ed.getJSON())` (`apps/desktop/src/lib/ui/notes/NoteEditor.svelte:223-225`).
2. The page passes it to `notes.change`, which calls `engine.change` and then `saver.touch()` (`apps/desktop/src/lib/modules/notesEngine.ts:321-325`).
3. `touch` marks dirty and writes now, or schedules the write after the adaptive gap (`apps/desktop/src/lib/modules/saver.ts:107-117`, `92-105`).
4. `startWrite` reads the snapshot and sets `durable` when 5 s have passed since the last durable write (`apps/desktop/src/lib/modules/saver.ts:49-56`).
5. `bindSaver` routes the write to `persistDoc` (`apps/desktop/src/lib/modules/notesEngine.ts:172-188`, `180-221`). The doc's title and snippet update the index entry in memory, and `persistDoc` calls `backend.saveNote` (`apps/desktop/src/lib/modules/notesEngine.ts:221`).
6. `saveNote` invokes `note_save` with `id`, `body` and `durable` (`apps/desktop/src/lib/platform/notes.ts:81-90`).
7. `note_save` (command at `apps/desktop/src-tauri/src/notes.rs:440-449`) calls `Store::save`, which checks the id and size, takes the write lock, and calls `write_atomic` (`apps/desktop/src-tauri/src/notes.rs:353-360`, `76-91`).
8. In the engine, `scheduleIndexSave` debounces the index write by 1 s (`apps/desktop/src/lib/modules/notesEngine.ts:225-232`); `notes_index_save` writes `index.json` (`apps/desktop/src-tauri/src/notes.rs:362-369`).
9. `syncSaveStatus` moves the page status line through "saving" and "saved" (`apps/desktop/src/lib/modules/notesEngine.ts:131-145`).

## If you change this

- **Hits:** [notes-saver](../objects/notes/notes-saver.md) (debounce and durability); [notes-engine](../objects/notes/notes-engine.md) (`persistDoc`, index debounce); [notes-backend](../objects/notes/notes-backend.md) (argument names); [notes-file-store](../objects/notes/notes-file-store.md) (`write_atomic`, lock, id check); `apps/desktop/tests/unit/lib/modules/saver.test.ts`, `tests/integration/lib/modules/notesEngine.test.ts`.
- **Does not hit:** the list and search. They read the index, not the saver's state.

## See

- Objects: [notes-editor](../objects/notes/notes-editor.md), [notes-saver](../objects/notes/notes-saver.md), [notes-engine](../objects/notes/notes-engine.md), [notes-backend](../objects/notes/notes-backend.md), [notes-file-store](../objects/notes/notes-file-store.md), [notes-index-file](../objects/notes/notes-index-file.md)
- Source: `apps/desktop/src/lib/modules/saver.ts`, `apps/desktop/src-tauri/src/notes.rs`
