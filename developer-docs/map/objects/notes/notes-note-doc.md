---
type: object
cluster: notes
universe: live # live | leftover | ghost
status: verified
description: The note body as TipTap JSON (ProseDoc) and the title, snippet, blank and sort helpers
cites: [apps/desktop/src/lib/modules/notes.ts, apps/desktop/src-tauri/src/notes.rs, apps/desktop/src/lib/modules/notesFixtures.ts, apps/desktop/tests/unit/lib/modules/notes.test.ts]
stamp: 8c4799dc12bf
---

# Note document (ProseDoc)

A note body is TipTap's JSON: `{ type: "doc", content: [...] }` (`apps/desktop/src/lib/modules/notes.ts:32-48`). By convention the first block is the title heading. Rust stores the same JSON as text without parsing it into a schema.

## Why this shape

The editor's own JSON is saved as-is, so there is no second format to drift from the editor. Title and snippet are derived from it on every save, so the list never needs the body loaded.

## Shape

- `emptyDoc()` is a document with one level-1 heading and no text (`apps/desktop/src/lib/modules/notes.ts:50-52`).
- `titleOf` takes the first block's text, whitespace-collapsed, max 80 chars (`apps/desktop/src/lib/modules/notes.ts:125-129`).
- `snippetOf` takes the text of the following blocks, max 160 chars (`apps/desktop/src/lib/modules/notes.ts:131-137`).
- `isBlank` is true when no text, task item, rule or code block exists (`apps/desktop/src/lib/modules/notes.ts:145-154`). Blank drafts are never saved.
- `newMeta` uses `crypto.randomUUID()` by default (`apps/desktop/src/lib/modules/notes.ts:150-160`).
- `ordered` puts pinned notes first and keeps relative order (`apps/desktop/src/lib/modules/notes.ts:162-167`); `reorder` clamps the target index (`apps/desktop/src/lib/modules/notes.ts:169-174`); `touchRecent` keeps 3 ids (`apps/desktop/src/lib/modules/notes.ts:176-178`).
- `inkLabel` prefers a custom ink name over the colour word (`apps/desktop/src/lib/modules/notes.ts:180-184`). `fileName` strips control and reserved characters, max 80, default "Untitled" (`apps/desktop/src/lib/modules/notes.ts:190-203`). `relativeTime` gives "Just now", "N min ago", a time, "Yesterday", a weekday or a date (`apps/desktop/src/lib/modules/notes.ts:205-221`).
- Rust computes the same title and snippet on load and reconcile: `derive_meta` takes the first line of `plain()` and the rest joined (`apps/desktop/src-tauri/src/notes.rs:150-162`, `109-148`). This is a second implementation. TS takes blocks, Rust takes lines, so the two can disagree on odd documents.

## Connected to

- **owns:** the ProseDoc type and the title and snippet rules.
- **owned-by:** none.
- **joins:** [notes-engine](notes-engine.md) (`persistDoc` derives meta on each save); [notes-index-file](notes-index-file.md) (title and snippet are stored there); [notes-editor](notes-editor.md) (produces it via `getJSON`).
- **looks-like-but-is-not:** [notes-text-serializer](notes-text-serializer.md) turns this doc into Markdown or text for export. It does not define the doc.

## If you change this

- **Hits:** `notes.ts` helpers; `notes.rs` `derive_meta`, `plain`, `collect_plain`; `apps/desktop/tests/unit/lib/modules/notes.test.ts:20`, `:48` (isBlank, titleOf/snippetOf); `apps/desktop/src/lib/modules/notesFixtures.ts:188`; [notes-note-doc](notes-note-doc.md)'s twin in [notes-text-serializer](notes-text-serializer.md) if node names change. Any change to node names breaks saved notes, which store TipTap node types.
- **Does not hit:** the editor's visual styling. A TipTap upgrade that renames a node is a data change.

## See

- Source: `apps/desktop/src/lib/modules/notes.ts`
- Rules: `apps/desktop/AGENTS.md`
