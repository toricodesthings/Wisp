---
type: process
status: verified
description: Export a note from the menu to a chosen file in Markdown, text, Word or PDF
consumes: [../objects/notes/notes-page.md, ../objects/notes/notes-note-doc.md, ../objects/notes/notes-text-serializer.md]
produces: [../objects/notes/notes-export.md]
cites: [apps/desktop/src/lib/pages/Notes.svelte, apps/desktop/src/lib/platform/notes.ts, apps/desktop/src/lib/modules/noteExport.ts, apps/desktop/src/lib/ui/notes/ExportMenu.svelte, apps/desktop/src-tauri/src/export.rs, apps/desktop/src-tauri/src/export/docx.rs, apps/desktop/src-tauri/src/export/pdf.rs, apps/desktop/tests/unit/lib/modules/noteExport.test.ts]
stamp: 4f61272b2699
---

# Note export

A menu choice saves the note through a Rust save dialog in one of four formats, and each format takes a different path to disk.

## Input → Movement → Output

The page sends the chosen format, a sanitized name, the JSON body, the HTML and the text to `export_note`. Rust validates the request, takes the busy flag, opens the save dialog and writes the file by format. The result is the file name, shown in a toast.

## Why this shape

Only Rust touches the path, so the webview never writes arbitrary files. The busy flag stops two dialogs at once, and Word and PDF need platform code that can only run in Rust.

## Steps

1. `ExportMenu` lists the formats; `availableFileFormats(isTauri())` gates Word and PDF (`apps/desktop/src/lib/ui/notes/ExportMenu.svelte:25`; `apps/desktop/src/lib/modules/noteExport.ts:19-21`).
2. `runSave` reads the body, takes HTML from the editor for the open note, and calls `saveNoteAs` (`apps/desktop/src/lib/pages/Notes.svelte:172-183`).
3. `saveNoteAs` builds the text for `md` and `txt`, suspends the outside-click watcher, and calls `exportNote` with a locale paper size (`apps/desktop/src/lib/platform/notes.ts:166-191`).
4. `export_note` validates the request and takes the busy flag (`apps/desktop/src-tauri/src/export.rs:93-100`), then opens the dialog (`apps/desktop/src-tauri/src/export.rs:103-115`).
5. `md` and `txt` write the given string (`apps/desktop/src-tauri/src/export.rs:124-131`).
6. `docx` parses the body JSON and writes `docx::build` output (`apps/desktop/src-tauri/src/export.rs:136-145`; `apps/desktop/src-tauri/src/export/docx.rs:232-251`).
7. `pdf` prints `render_html(html)` in an off-screen WebView2 window and copies the temp PDF (`apps/desktop/src-tauri/src/export.rs:142-153`; `apps/desktop/src-tauri/src/export/pdf.rs:55-198`). Off Windows it fails with "PDF export is Windows only" (`apps/desktop/src-tauri/src/export/pdf.rs:200-203`).
8. The file name is returned and shown as "Saved <name>" (`apps/desktop/src/lib/pages/Notes.svelte:179`).

## If you change this

- **Hits:** `export.rs` (signature and argument names used by `apps/desktop/src/lib/platform/notes.ts:151-153`); `docx.rs` mapping; `pdf.rs` `render_html` and CSP; `noteExport.ts`; `Notes.svelte` error messages; `apps/desktop/tests/unit/lib/modules/noteExport.test.ts`.
- **Does not hit:** saved notes. Export never writes to the notes folder.

## See

- Objects: [notes-export](../objects/notes/notes-export.md), [notes-page](../objects/notes/notes-page.md), [notes-text-serializer](../objects/notes/notes-text-serializer.md), [notes-note-doc](../objects/notes/notes-note-doc.md)
- Source: `apps/desktop/src-tauri/src/export.rs`, `apps/desktop/src/lib/platform/notes.ts`
