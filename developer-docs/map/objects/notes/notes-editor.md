---
type: object
cluster: notes
universe: live # live | leftover | ghost
status: verified
description: TipTap note editor (NoteEditor.svelte), its format handle and the format toolbar state
cites: [apps/desktop/src/lib/ui/notes/NoteEditor.svelte, apps/desktop/src/lib/ui/notes/editorTypes.ts, apps/desktop/src/lib/ui/notes/FormatBar.svelte, apps/desktop/src/lib/pages/Notes.svelte, apps/desktop/tests/e2e/notes-bundle.test.ts]
stamp: dd14b7ea827e
---

# Note editor (TipTap)

`NoteEditor.svelte` mounts a TipTap editor on a `div` through an attachment and reports its JSON upward. `editorTypes.ts` defines the `FormatState` the toolbar reads and the `NoteEditorHandle` the toolbar calls. The name "note" is the product word; TipTap is the library.

## Why this shape

TipTap loads through dynamic imports (`apps/desktop/src/lib/ui/notes/NoteEditor.svelte:128-148`), so the editor and its extensions are their own chunk and stay out of the entry bundle. The editor is imperative: Svelte only mounts it and passes callbacks, and state flows out through `onUpdate` and `onTransaction`.

## Shape

- Props: `content`, `autofocus`, `meta` (the ink and "Edited" line), and callbacks `onchange`, `onformat`, `onready`, `onblur`, `onflush`, `ontyping`, `onopenlink` (`apps/desktop/src/lib/ui/notes/NoteEditor.svelte:23-34`).
- `mountEditor` builds the editor once per `{#key}` (the page keys it, see [notes-page](notes-page.md)). A stale editor from a leaving view reports nothing (`apps/desktop/src/lib/ui/notes/NoteEditor.svelte:1-4`, `:124`).
- Extensions: StarterKit with headings 1 and 2 and autolink links that do not open on click (`:206-209`); TaskList and TaskItem with nesting (`:210-211`); Highlight; Placeholder ("Title" for the first heading, otherwise "Start writing. It saves as you go.") (`:213-220`); a custom `MetaLine` decoration (`:150-183`); `NoteShortcuts` (`:185-199`).
- Shortcuts: Mod-Shift-c task list, Mod-Alt-1/2/0 heading and paragraph, Mod-k calls `onopenlink` (`:189-195`).
- Each transaction calls `onformat(readFormat(ed))` in a microtask (`:228-232`). `readFormat` reads heading level, blockquote, code block and marks (`:39-62`).
- `onUpdate` calls `onchange(() => ed.getJSON())` (`:224-226`); the page passes this to `notes.change` (see [notes-engine](notes-engine.md)).
- Teardown calls `onflush` (`:255`), so the page flushes when the editor unmounts.
- `makeHandle` (`:64-109`) implements the toolbar actions. `setLink` adds `https://` to a bare host (`:94-102`).
- `FormatBar.svelte` builds its tool table (`:57-85`), calls `editor.setStyle` (`:176`) and runs tool actions (`:207`); undo and redo at `:294`, `:306`.
- `$effect` at `apps/desktop/src/lib/ui/notes/NoteEditor.svelte:113-117` pushes `meta` into the editor with a dispatch. It is the one effect in this folder; the file comments why.
- Keyboard typing reaches the page through `onkeydown` (`apps/desktop/src/lib/ui/notes/NoteEditor.svelte:259-263`), which calls `ontyping` for single printable keys.

## Connected to

- **owns:** the editor instance and `FormatState`.
- **owned-by:** [notes-page](notes-page.md) mounts it and holds `format` and `editor`.
- **joins:** [notes-note-doc](notes-note-doc.md) (JSON in and out); [notes-engine](notes-engine.md) via `onchange`; [notes-export](notes-export.md) reads `getHTML` from the handle.
- **looks-like-but-is-not:** `FormatBar` is a toolbar, not a second editor. It only sees the handle.

## If you change this

- **Hits:** `NoteEditor.svelte` extensions and shortcuts; `editorTypes.ts` (`FormatState`, `INITIAL_FORMAT`, `NoteEditorHandle`); `FormatBar.svelte` tool table; [notes-note-doc](notes-note-doc.md) (node names saved to disk); `apps/desktop/tests/e2e/notes-bundle.test.ts:22` (TipTap stays out of the entry chunk); `Notes.svelte` shortcut keys (the page also handles Ctrl+N, F, S and Escape).
- **Does not hit:** the saver. Editor changes reach it only through `onchange`.

## See

- Source: `apps/desktop/src/lib/ui/notes/NoteEditor.svelte`
- Rules: `apps/desktop/AGENTS.md` (the `$effect` rule)
