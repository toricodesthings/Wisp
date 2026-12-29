---
type: object
cluster: notes
universe: live # live | leftover | ghost
status: verified
description: createSaver: write-through with adaptive gap, durable every 5 s and on flush, retry on failure
cites: [apps/desktop/src/lib/modules/saver.ts, apps/desktop/src/lib/modules/notesEngine.ts, apps/desktop/src/lib/platform/notes.ts, apps/desktop/src-tauri/src/notes.rs, apps/desktop/tests/unit/lib/modules/saver.test.ts, apps/desktop/tests/integration/lib/modules/notesEngine.test.ts]
stamp: 47a1157df4fa
---

# Notes saver

`createSaver` is the write-through loop for one open note: edits call `touch`, and at most one write is in flight at a time. The file is the only storage; there is no separate save queue.

## Why this shape

Each write takes a snapshot when it starts, not when `touch` was called, so the latest text always wins and an edit during a write is written next. Durability is paid for sparingly: `fsync` runs at most every 5 s and on `flush`.

## Shape

- `createSaver<T>({ read, write, now, after, cancel, onState, durableEveryMs })` (`apps/desktop/src/lib/modules/saver.ts:3-22`).
- `startWrite` reads the snapshot lazily (`apps/desktop/src/lib/modules/saver.ts:49`) and sets `needDurable` when the call asks for it or 5 s have passed since the last durable write (`apps/desktop/src/lib/modules/saver.ts:53`, `26`).
- The gap after each write is `min(200, 4 × cost)` ms (`apps/desktop/src/lib/modules/saver.ts:71`); `schedule` waits out the gap before the next write (`apps/desktop/src/lib/modules/saver.ts:92-105`).
- On error, `isDirty` and `lastError` are set and the saver does not retry on its own (`apps/desktop/src/lib/modules/saver.ts:74-77`, `81`). The engine retries through `touch` after 2 s (`apps/desktop/src/lib/modules/notesEngine.ts:139-145`).
- `flush` cancels the gap and writes `durable = true` if dirty (`apps/desktop/src/lib/modules/saver.ts:119-126`).
- `pending(ms)` is true only after `ms` of unsaved work (`apps/desktop/src/lib/modules/saver.ts:128-131`); the engine uses 300 ms for the "Saving" state (`apps/desktop/src/lib/modules/notesEngine.ts:146`).
- `bindSaver` destroys the previous saver and reads through `currentReader` or the cached doc (`apps/desktop/src/lib/modules/notesEngine.ts:168-184`); `persistDoc` calls `backend.saveNote(id, doc, durable)` (`apps/desktop/src/lib/modules/notesEngine.ts:182-223`).
- Rust `note_save` takes the `durable` flag and calls `write_atomic(..., durable)` (`apps/desktop/src-tauri/src/notes.rs:445-454`, `76-91`).
- The page shows the status line at `apps/desktop/src/lib/pages/Notes.svelte:241-248`.

## Connected to

- **owns:** the debounce and durability policy.
- **owned-by:** [notes-engine](notes-engine.md) creates one saver per open note and calls `touch`, `flush` and `destroy`.
- **joins:** [notes-backend](notes-backend.md) (`saveNote`); [notes-file-store](notes-file-store.md) (`note_save`).
- **looks-like-but-is-not:** the index debounce (1 s, `apps/desktop/src/lib/modules/notesEngine.ts:225-232`) is in the engine. It is separate and does not use this saver.

## If you change this

- **Hits:** `saver.ts`; `apps/desktop/tests/unit/lib/modules/saver.test.ts` (4 tests: lines 41, 91, 129, 159); `apps/desktop/tests/integration/lib/modules/notesEngine.test.ts:143` (retry); `notesEngine.ts` `bindSaver`, `syncSaveStatus`; `notes.rs` `note_save` durable path; the status strings in `Notes.svelte`.
- **Does not hit:** the index writer. Changing the saver's gap or durable interval does not change how often `index.json` is written.

## See

- Source: `apps/desktop/src/lib/modules/saver.ts`
- Rules: `apps/desktop/AGENTS.md`
