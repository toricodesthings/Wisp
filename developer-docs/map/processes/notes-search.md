---
type: process
status: verified
description: A search query goes from the field to a Rust body scan and back to the filtered list
consumes: [../objects/notes/notes-engine.md, ../objects/notes/notes-collection.md]
produces: [../objects/notes/notes-collection.md, ../objects/notes/notes-file-store.md]
cites: [apps/desktop/src/lib/modules/notesEngine.ts, apps/desktop/src/lib/platform/notes.ts, apps/desktop/src/lib/modules/notesView.ts, apps/desktop/src-tauri/src/notes.rs, apps/desktop/tests/integration/lib/modules/notesEngine.test.ts, apps/desktop/tests/unit/lib/modules/notesView.test.ts]
stamp: d6d5d402acb1
---

# Note search

A query is debounced in the engine, answered by a full scan of the note files, and shown as the filtered list with highlights.

## Input → Movement → Output

The search field sets the query on the engine, which waits 150 ms and asks the backend. Rust reads every note file, flattens its text and returns one snippet per matching note (at most 200). The list keeps notes whose id is a hit or whose title or snippet contains the query.

## Why this shape

Search reads bodies, but the list holds only titles and snippets. Scanning on the Rust side keeps the UI thread free, and the engine drops answers for older queries so a slow scan cannot overwrite a newer one.

## Steps

1. `engine.search(q)` stores the query, clears the old timer and emits (`apps/desktop/src/lib/modules/notesEngine.ts:492-502`).
2. After 150 ms the engine calls `backend.searchNotes` (`apps/desktop/src/lib/modules/notesEngine.ts:503-505`).
3. `searchNotes` trims and invokes `notes_search`; errors return `[]` (`apps/desktop/src/lib/platform/notes.ts:118-128`).
4. Rust `search` skips non-id stems and unreadable files, flattens each body with `plain`, and takes `snippet_around` the first match (`apps/desktop/src-tauri/src/notes.rs:402-443`, `164-183`).
5. The engine accepts the result only if its sequence number is still current (`apps/desktop/src/lib/modules/notesEngine.ts:505-509`).
6. `filterNotes` keeps hit ids and title or snippet matches; `highlightSegments` marks the matched text (`apps/desktop/src/lib/modules/notesView.ts:49-62`, `49-67`).

## If you change this

- **Hits:** `notes.rs` `search`, `snippet_around`, `plain` (must match the TS serializer, see [notes-text-serializer](../objects/notes/notes-text-serializer.md)); `notesEngine.ts` debounce and sequence; `platform/notes.ts` preview search; `notesView.ts` filter; `apps/desktop/tests/integration/lib/modules/notesEngine.test.ts:143` (stale answers dropped); `apps/desktop/tests/unit/lib/modules/notesView.test.ts:34`.
- **Does not hit:** saving. Search reads files already on disk, so an unsaved edit is not searchable until it is written.

## See

- Objects: [notes-engine](../objects/notes/notes-engine.md), [notes-backend](../objects/notes/notes-backend.md), [notes-file-store](../objects/notes/notes-file-store.md), [notes-collection](../objects/notes/notes-collection.md)
- Source: `apps/desktop/src-tauri/src/notes.rs`, `apps/desktop/src/lib/modules/notesEngine.ts`
