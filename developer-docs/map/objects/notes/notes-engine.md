---
type: object
cluster: notes
universe: live # live | leftover | ghost
status: verified
description: NotesEngine and the notes store: open, draft, soft delete with undo, search, save status
cites: [apps/desktop/src/lib/modules/notesEngine.ts, apps/desktop/src/lib/modules/notes.svelte.ts, apps/desktop/src/lib/platform/notes.ts, apps/desktop/src/lib/modules/notes.ts, apps/desktop/tests/integration/lib/modules/notesEngine.test.ts]
stamp: 5420b9246bd1
---

# Notes engine and store

`NotesEngine` is the state machine for the notes page: which note is open, the unsaved draft, the index, the body cache, soft delete and search. `notes` (`apps/desktop/src/lib/modules/notes.svelte.ts:107`) is a Svelte wrapper that holds the latest snapshot in `$state.raw` and forwards calls.

## Why this shape

The engine is plain TypeScript with injectable timers and backend, so the flows are testable without Svelte or Tauri. The store only mirrors its snapshot, so each change replaces one object.

## Shape

- `NotesEngine` takes a `NotesBackend`, an `onChange` and timers (`apps/desktop/src/lib/modules/notesEngine.ts:93-100`). `snapshot()` (`apps/desktop/src/lib/modules/notesEngine.ts:102-117`) is pushed by `emit` (`apps/desktop/src/lib/modules/notesEngine.ts:119-121`).
- A new note starts as a draft that is not in the index. `persistDoc` skips blank drafts (`apps/desktop/src/lib/modules/notesEngine.ts:183-184`) and promotes the first non-blank save into the index (`apps/desktop/src/lib/modules/notesEngine.ts:186-202`).
- `open` flushes the previous note first (`apps/desktop/src/lib/modules/notesEngine.ts:287-289`), reads the body from cache or backend (`apps/desktop/src/lib/modules/notesEngine.ts:299`) and rebinds the saver.
- `remove` is soft: it drops the note from the index and holds it in `pendingDelete` (set at `apps/desktop/src/lib/modules/notesEngine.ts:448`) with a 15 s undo window (`apps/desktop/src/lib/modules/notesEngine.ts:426-432`). The undo timer, or the next action, calls `commitPendingDelete`, which purges the file (`apps/desktop/src/lib/modules/notesEngine.ts:242-249`).
- `undo` restores the note at its old index from `pendingDelete`, including the cached body (`apps/desktop/src/lib/modules/notesEngine.ts:468-482`).
- `search` debounces 150 ms and drops stale answers by sequence number (`apps/desktop/src/lib/modules/notesEngine.ts:492-501`).
- Save status is derived in `syncSaveStatus` (`apps/desktop/src/lib/modules/notesEngine.ts:131-145`): "failed" schedules a `touch` retry after 2 s (`apps/desktop/src/lib/modules/notesEngine.ts:139-145`); "saving" appears after 300 ms of pending work (`apps/desktop/src/lib/modules/notesEngine.ts:146-148`).
- Toasts: undo toasts last until the pending delete commits; message toasts clear after 3.5 s or 6 s with an action (`apps/desktop/src/lib/modules/notesEngine.ts:526-537`).

- A failed read is never cached: `readCached` returns null and the engine shows a toast (`apps/desktop/src/lib/modules/notesEngine.ts:275`, `293`, `390`).
- `remove` flushes the open note before deleting, so `undo` restores the live text (`apps/desktop/src/lib/modules/notesEngine.ts:444-448`).

## Connected to

- **owns:** the index state, see [notes-index-file](notes-index-file.md); the write path, see [notes-saver](notes-saver.md).
- **owned-by:** [notes-page](notes-page.md) calls `notes.*`.
- **joins:** [notes-backend](notes-backend.md) (`NotesBackend` interface); [notes-collection](notes-collection.md) reads `notes.view`, `hits` and `inkFilter`.
- **looks-like-but-is-not:** `settings.notesShelf` (`apps/desktop/src/lib/modules/notes.svelte.ts:82-89`) is a `ui/settings-store` value for shelf visibility, not engine state.

## If you change this

- **Hits:** `notesEngine.ts`; `notes.svelte.ts` getters (the page reads them by name); [notes-saver](notes-saver.md) (`bindSaver`, `persistDoc`); `apps/desktop/tests/integration/lib/modules/notesEngine.test.ts:53`, `:87`, `:143`.
- **Does not hit:** `apps/desktop/src/lib/ui/notes/*` components. They receive props from the page and never call the backend.

## See

- Source: `apps/desktop/src/lib/modules/notesEngine.ts`
- Rules: `apps/desktop/AGENTS.md`
