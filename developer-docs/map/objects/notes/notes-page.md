---
type: object
cluster: notes
universe: live # live | leftover | ghost
status: verified
description: The Notes page (Notes.svelte): lifecycle flushes, keyboard shortcuts, layout and save status
cites: [apps/desktop/src/lib/pages/Notes.svelte, apps/desktop/src/lib/island/Island.svelte, apps/desktop/src/lib/ui/notes/hold.ts, apps/desktop/src/lib/ui/Tabs.svelte, apps/desktop/src/lib/platform/window.ts, apps/desktop/tests/e2e/notes-bundle.test.ts, apps/desktop/tests/integration/lib/modules/notesEngine.test.ts]
stamp: f7df6d2c1944
---

# Notes page

The page `Notes.svelte` glues the engine, the editor, the list and the menus together. It is a lazy chunk of the island (`island/Island.svelte`, loader at `:74`, render at `:963-964`), so the editor, list and export code load only when the user opens Notes.

## Why this shape

The page owns the window-level behaviour: it flushes on hide and unmount so the last edit is on disk, it holds focus while a text field is active, and it routes keys. The data lives in the engine; the page only reads `notes.*` and calls its methods.

## Shape

- Mount: `mountNotes` calls `notes.load()` and registers a `visibilitychange` flush when the document is hidden (`apps/desktop/src/lib/pages/Notes.svelte:88-95`). Cleanup removes the listener, releases `holdFocus(false)` and calls `notes.unmount()` (`:89-96`), which commits any pending delete and flushes (see [notes-engine](notes-engine.md)).
- Focus: entering a text field calls `holdFocus(true)`; leaving it releases unless focus moves inside the stage (`apps/desktop/src/lib/pages/Notes.svelte:106-112`). `holdFocus` lives in `apps/desktop/src/lib/platform/window.ts:34`; the comment on `:108` says Windows routes keys only while the island holds focus.
- Keys (`onKeyDown`, `:218-228`): Ctrl/Cmd+N new note, +F search (opens the shelf if closed), +\ toggle shelf, +S flush; Escape closes menus, clears the query, leaves the board, or flushes (`:225-227`).
- Editor: `{#key "${openId}:${docVersion}"}` remounts the editor on every note switch (`:281`). `onchange` calls `notes.change`, `onblur` and `onflush` call `notes.flush`, `ontyping` shows the typing state (`:286-291`).
- Save status: a `role="status"` line reads "Saving", "Couldn't save" or "Saved" from `notes.saveStatus` (`:233-240`).
- Meta line: "Edited <relative time>" with the ink dot, hidden for a fresh draft (`:48-53`).
- Copy and save: `runCopy` and `runSave` close menus, read `notes.bodyOf`, take HTML from the editor only for the open note, and report to a toast with a retry (`:163-178`); see [notes-export](notes-export.md).
- `hold.ts` (`ui/notes/hold.ts`) exports `hold`, which returns a transition object and is attached with `{@attach hold}` in `apps/desktop/src/lib/ui/Tabs.svelte:93`, not by the notes page itself.

## Connected to

- **owns:** page layout, lifecycle, key routing and menu state (`menuNoteId`, `exportNoteId`, `linkOpen`).
- **owned-by:** `island/Island.svelte` (lazy loader and render).
- **joins:** [notes-engine](notes-engine.md), [notes-editor](notes-editor.md), [notes-collection](notes-collection.md), [notes-export](notes-export.md); `ui/menu` (`Menu` used by `ExportMenu`); `island/shelf` (`Shelf` import at `apps/desktop/src/lib/pages/Notes.svelte:3`).
- **looks-like-but-is-not:** `hold.ts` lives in `ui/notes/` but serves `Tabs`. Changing it changes page navigation.

## If you change this

- **Hits:** `Notes.svelte`; `Island.svelte` `LOADERS` and page render; `apps/desktop/tests/e2e/notes-bundle.test.ts:22` (chunk split); `tests/integration/lib/modules/notesEngine.test.ts` for the flush rules the page relies on; `ui/Tabs.svelte` if `hold.ts` changes.
- **Does not hit:** the saver and the Rust store. The page flushes through the engine and never calls `invoke`.

## See

- Source: `apps/desktop/src/lib/pages/Notes.svelte`
- Rules: `apps/desktop/AGENTS.md`
