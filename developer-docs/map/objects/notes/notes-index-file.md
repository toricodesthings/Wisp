---
type: object
cluster: notes
universe: live # live | leftover | ghost
status: verified
description: index.json: the note list, inks, pins, order and recent ids; tolerant TS parse, Rust rebuild
cites: [apps/desktop/src/lib/modules/notes.ts, apps/desktop/src-tauri/src/notes.rs, apps/desktop/src/lib/modules/notesEngine.ts, apps/desktop/src/lib/platform/notes.ts, apps/desktop/tests/unit/lib/modules/notes.test.ts, apps/desktop/tests/integration/lib/modules/notesEngine.test.ts]
stamp: abf95084f0e7
---

# Notes index (index.json)

The one file that holds note metadata: `{ v: 1, inks, notes, recent }`. The TS type is `NotesIndex` (`apps/desktop/src/lib/modules/notes.ts:25-30`); Rust writes it as raw JSON and rebuilds it (`apps/desktop/src-tauri/src/notes.rs:248-253`).

## Why this shape

Per-note bodies live in their own files, but list order, pins, ink colours and custom ink names exist only here. The index is therefore the only copy of that state, not a cache.

## Shape

- Ink names: `INKS` is five fixed keys (`apps/desktop/src/lib/modules/notes.ts:4`); `inks` maps a key to a trimmed custom name (`apps/desktop/src/lib/modules/notes.ts:63-68`).
- `parseIndex` never throws: bad JSON or a non-object gives an empty index (`apps/desktop/src/lib/modules/notes.ts:94-98`); entries without a string id are dropped (`apps/desktop/src/lib/modules/notes.ts:73`); unknown inks become `null` (`apps/desktop/src/lib/modules/notes.ts:77`); `recent` keeps only known ids and at most 3 (`apps/desktop/src/lib/modules/notes.ts:87-92`).
- Rust `save_index` requires a top-level `notes` key (`apps/desktop/src-tauri/src/notes.rs:362-369`).
- A rebuilt index sets every note to ink `yellow`, unpinned, with mtime as `created` and `updated` (`apps/desktop/src-tauri/src/notes.rs:222-240`, `303-314`). Pins, inks, custom names and order are not recoverable from files.
- `reconcile` sets `updated` from the file mtime when the file is newer (`apps/desktop/src-tauri/src/notes.rs:283`), so `updated` is not always the editor's timestamp.
- The engine writes the index on a 1 s debounce (`apps/desktop/src/lib/modules/notesEngine.ts:225-232`), immediately for pin, ink, move, delete, duplicate and name changes (`apps/desktop/src/lib/modules/notesEngine.ts:361`, `362`, `416`, `451`, `459`, `391`), and on `flush` (`apps/desktop/src/lib/modules/notesEngine.ts:327-336`).
- A preview copy lives under `localStorage` key `wisp.notes.index` (`apps/desktop/src/lib/platform/notes.ts:23`).

## Connected to

- **owns:** nothing.
- **owned-by:** [notes-file-store](notes-file-store.md) (Rust reads, rebuilds and writes it).
- **joins:** [notes-engine](notes-engine.md) builds and saves it; [notes-backend](notes-backend.md) loads and saves it; [notes-collection](notes-collection.md) renders its `notes` order.
- **looks-like-but-is-not:** `index.json` is not a list of note bodies. Body JSON is in `<uuid>.json` ([notes-note-doc](notes-note-doc.md)).

## If you change this

- **Hits:** `notes.ts` `NotesIndex`/`parseIndex`/`emptyIndex`; `notes.rs` `EMPTY_INDEX` (`apps/desktop/src-tauri/src/notes.rs:14`), `rebuild_index`, `reconcile`; `notesEngine.ts` writers; `apps/desktop/tests/unit/lib/modules/notes.test.ts:106` (parseIndex) and `tests/integration/lib/modules/notesEngine.test.ts`. Bump `v` only with a migration: existing `index.json` files are parsed without a version check.
- **Does not hit:** the body files. Changing a note body's shape goes through [notes-note-doc](notes-note-doc.md), not this card.

## See

- Source: `apps/desktop/src/lib/modules/notes.ts`, `apps/desktop/src-tauri/src/notes.rs`
- Rules: `apps/desktop/AGENTS.md`
