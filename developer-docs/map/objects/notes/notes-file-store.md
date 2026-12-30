---
type: object
cluster: notes
universe: live # live | leftover | ghost
status: verified
description: Rust Store over app_data_dir()/notes: one JSON file per note, atomic writes, id checks
cites: [apps/desktop/src-tauri/src/notes.rs, apps/desktop/src-tauri/src/lib.rs, apps/desktop/src-tauri/src/controls.rs, apps/desktop/src-tauri/src/export.rs, apps/desktop/src-tauri/tests/notes.rs, apps/desktop/src/lib/platform/notes.ts, apps/desktop/tests/integration/lib/modules/notesEngine.test.ts, apps/desktop/tests/unit/lib/modules/notes.test.ts]
stamp: de215432dd38
---

# Notes file store

The Rust side of notes: one `<uuid>.json` file per note plus `index.json`, all under `app_data_dir()/notes`. The product word is "note"; the Rust type is `Store` (`apps/desktop/src-tauri/src/notes.rs:185`), guarded by `NotesState` (`apps/desktop/src-tauri/src/notes.rs:16`).

## Why this shape

Files are the durable record, and Rust writes them off the UI thread. Every write goes to a `.tmp` file and is renamed over the target, so a crash mid-write leaves the previous version in place.

## Shape

- `notes_dir` resolves `app_data_dir()/notes` (`apps/desktop/src-tauri/src/notes.rs:410-415`).
- `write_atomic` writes `<name>.tmp`, calls `sync_data` only when `durable` is set, then renames; a failed rename removes the tmp (`apps/desktop/src-tauri/src/notes.rs:76-91`). The directory is not fsynced.
- Writes serialize through `NotesState::lock` (`apps/desktop/src-tauri/src/notes.rs:22-30`), a Mutex + Condvar busy flag released by `WriteGuard::drop` (`apps/desktop/src-tauri/src/notes.rs:47-54`).
- Id check: `is_valid_id` needs 36 chars of lowercase hex or `-` (`apps/desktop/src-tauri/src/notes.rs:62-67`). `read`, `save`, `purge` return "invalid note id" otherwise (`apps/desktop/src-tauri/src/notes.rs:342-343`, `:354-356`, `:372-374`). Index rebuild and search skip other file stems (`apps/desktop/src-tauri/src/notes.rs:211-213`, `420-422`).
- Size: `validate_json` rejects bodies over `MAX_BYTES` (4 MiB) and non-JSON (`apps/desktop/src-tauri/src/notes.rs:11`, `69-74`).
- `load` deletes stray `*.tmp` (`apps/desktop/src-tauri/src/notes.rs:194-204`, `323`), rebuilds a missing index from files (`apps/desktop/src-tauri/src/notes.rs:313-317`), renames an unparsable index to `index.corrupt-<unix>.json` and rebuilds (`apps/desktop/src-tauri/src/notes.rs:327-333`), and otherwise runs `reconcile`: files newer than their index entry are re-read (`apps/desktop/src-tauri/src/notes.rs:256-265`) and orphan files are added at the top (`apps/desktop/src-tauri/src/notes.rs:287-299`).
- `search` reads every file, flattens it with `plain` and returns up to `MAX_HITS` = 200 snippets (`apps/desktop/src-tauri/src/notes.rs:13`, `399-438`).
- `purge` treats a missing file as success (`apps/desktop/src-tauri/src/notes.rs:377-380`).
- Commands: `notes_load`, `note_read`, `note_save`, `notes_index_save`, `note_purge`, `notes_search` (`apps/desktop/src-tauri/src/notes.rs:428-471`), registered in `apps/desktop/src-tauri/src/lib.rs:216-222`; state managed at `apps/desktop/src-tauri/src/lib.rs:143`.
- Quit (the `quit` command and the tray item) calls `wait_idle(1 s)` first (`apps/desktop/src-tauri/src/controls.rs:49-55`, `94-98`; `apps/desktop/src-tauri/src/notes.rs:32-42`).
- Rust tests in `apps/desktop/src-tauri/tests/notes.rs` cover atomic save, stray tmp removal, reconcile, `wait_idle`, id and size rejection, corrupt-index rebuild and search.

## Connected to

- **owns:** the index file shape is in [notes-index-file](notes-index-file.md) (written here, parsed in TS).
- **owned-by:** `island/controls` (the quit and tray path in `controls.rs`).
- **joins:** [notes-backend](notes-backend.md) calls these commands by name; [notes-saver](notes-saver.md) drives `note_save` through [notes-engine](notes-engine.md); bodies are [notes-note-doc](notes-note-doc.md) JSON.
- **looks-like-but-is-not:** [notes-export](notes-export.md) imports `MAX_BYTES` from here but writes no note files; its output goes to a user-picked path.

## If you change this

- **Hits:** `apps/desktop/src/lib/platform/notes.ts:52-118` (command and argument names: `id`, `body`, `index`, `durable`, `query`); [notes-index-file](notes-index-file.md) (`rebuild_index` and `reconcile` must produce what `parseIndex` accepts); `apps/desktop/src-tauri/src/export.rs:7` (`MAX_BYTES`); `apps/desktop/src-tauri/src/controls.rs:49-55` if the quit wait changes; `apps/desktop/tests/integration/lib/modules/notesEngine.test.ts` and `apps/desktop/tests/unit/lib/modules/notes.test.ts:106`; `apps/desktop/src-tauri/tests/notes.rs`.
- **Does not hit:** the browser-preview path in `platform/notes.ts` (localStorage, no Rust). Renaming a file on disk strands every existing user note: `index.json` and `<uuid>.json` names are a compatibility contract.

## See

- Source: `apps/desktop/src-tauri/src/notes.rs`
- Rules: `apps/desktop/src-tauri/AGENTS.md`
