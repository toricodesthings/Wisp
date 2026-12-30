---
type: object
cluster: notes
universe: live # live | leftover | ghost
status: verified
description: Note export: .md/.txt, Word (docx-rs) and PDF (WebView2 PrintToPdf), plus copy to clipboard
cites: [apps/desktop/src/lib/modules/noteExport.ts, apps/desktop/src/lib/ui/notes/ExportMenu.svelte, apps/desktop/src/lib/platform/notes.ts, apps/desktop/src/lib/platform/window.ts, apps/desktop/src/lib/pages/Notes.svelte, apps/desktop/src-tauri/src/export.rs, apps/desktop/src-tauri/src/export/docx.rs, apps/desktop/src-tauri/src/export/pdf.rs, apps/desktop/tests/unit/lib/modules/noteExport.test.ts, apps/desktop/src-tauri/tests/export.rs]
stamp: 8bd76b190c40
---

# Note export

Saves a note as Markdown, plain text, Word or PDF through a native save dialog that Rust opens, and copies it to the clipboard as Markdown, text or formatted HTML. The menu is `ExportMenu.svelte`; the save command is `export_note` in `apps/desktop/src-tauri/src/export.rs`.

## Why this shape

The dialog and all file writes happen in Rust, so the webview never gets a path. Word and PDF need Rust-side work (`docx-rs`, WebView2 printing), so they are only offered in the desktop app.

## Shape

- Formats: `validate_request` maps `md`, `txt`, `docx`, `pdf` to filter names and extensions and rejects others (`apps/desktop/src-tauri/src/export.rs:50-66`). Bodies over `MAX_BYTES` are rejected (`apps/desktop/src-tauri/src/export.rs:56-58`).
- One export at a time: `ExportState` is an `AtomicBool` compare-exchange; a second call returns "busy" (`apps/desktop/src-tauri/src/export.rs:12-21`, `82-89`). The page shows "Export already running" (`apps/desktop/src/lib/pages/Notes.svelte:173-175`).
- The dialog runs with `set_parent(&window)` in Rust (`apps/desktop/src-tauri/src/export.rs:103-115`).
- `md` and `txt` write the JS-built string (`apps/desktop/src-tauri/src/export.rs:124-131`, `apps/desktop/src/lib/platform/notes.ts:173`).
- `docx` parses the ProseDoc JSON and calls `docx::build` (`apps/desktop/src-tauri/src/export.rs:136-145`). `docx.rs` maps headings (`:164`), lists with numbering (`:24-32`, `:108-158`), block quotes with a left border (`:181-197`), code blocks with shading (`:198-214`), rules (`:215-226`) and links as external hyperlinks (`:96-98`). Unknown node types are dropped silently (`:227`).
- `pdf` renders the HTML passed from the page through `render_html` (`apps/desktop/src-tauri/src/export/pdf.rs:4-53`) with a CSP of `default-src 'none'` (`apps/desktop/src-tauri/src/export/pdf.rs:17`), prints it in an off-screen WebView2 window (`apps/desktop/src-tauri/src/export/pdf.rs:114-121`) with paper 8.5 × 11 or A4 (`apps/desktop/src-tauri/src/export/pdf.rs:155`), and copies the temp file (`apps/desktop/src-tauri/src/export.rs:142-153`). The Windows implementation is `#[cfg(windows)]`; other platforms return "PDF export is Windows only" (`apps/desktop/src-tauri/src/export/pdf.rs:200-203`).
- The HTML is the open editor's `getHTML()` when the note is open (`apps/desktop/src/lib/pages/Notes.svelte:159`, `:177`), otherwise `docToHtml` from the saved doc.
- Locale paper: letter for US, CA, MX, PH, CL, CO, else A4 (`apps/desktop/src/lib/modules/noteExport.ts:7-17`).
- Formats offered: all four when `isTauri()`, else `md` and `txt` (`apps/desktop/src/lib/modules/noteExport.ts:19-21`; `apps/desktop/src/lib/ui/notes/ExportMenu.svelte:19`).
- Copy: `copyAs` writes Markdown or text, or HTML plus plain via `ClipboardItem` (`apps/desktop/src/lib/modules/noteExport.ts:89-114`). `docToHtml` (`:80-82`) only allows `http:`, `https:` and `mailto:` links (`:32-32`).
- Native save suspends the outside-click watcher around the dialog (`apps/desktop/src/lib/platform/notes.ts:185-189`).

## Connected to

- **owns:** export formats and the copy payloads.
- **owned-by:** [notes-page](notes-page.md) (`runSave`, `runCopy`).
- **joins:** [notes-text-serializer](notes-text-serializer.md) (`.md`/`.txt` text); [notes-note-doc](notes-note-doc.md) (input to docx); [notes-editor](notes-editor.md) (`getHTML`); [notes-backend](notes-backend.md) (`saveNoteAs`, `exportNote`); `platform/window` (`watchOutside`).
- **looks-like-but-is-not:** [notes-file-store](notes-file-store.md) also imports `MAX_BYTES`, but it writes only note files. Export writes only to the path the user picked, or to the app cache for the PDF temp.

## If you change this

- **Hits:** `export.rs` (command signature and argument names used by `apps/desktop/src/lib/platform/notes.ts:151-153`); `docx.rs` node mapping; `pdf.rs` `render_html` and the CSP; `noteExport.ts`; `apps/desktop/tests/unit/lib/modules/noteExport.test.ts` (lines 30, 39, 44, 70); `Notes.svelte` error messages (`:167-178`); `ExportMenu.svelte` items.
- **Does not hit:** the saved note file. Export never writes to the notes folder.
- **Known gaps:** the PDF item is offered on any Tauri build, but PDF only works on Windows (`apps/desktop/src-tauri/src/export/pdf.rs:200-203`); the page then shows "Couldn't make the PDF" (`apps/desktop/src/lib/pages/Notes.svelte:169-172`). `apps/desktop/src-tauri/tests/export.rs` covers `validate_request`, `sanitize_filename`, a docx build and the PDF template's CSP.

## See

- Source: `apps/desktop/src-tauri/src/export.rs`, `apps/desktop/src/lib/modules/noteExport.ts`
- Rules: `apps/desktop/src-tauri/AGENTS.md`
