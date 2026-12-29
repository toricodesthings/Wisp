---
type: object
cluster: notes
universe: live # live | leftover | ghost
status: verified
description: noteText.ts: pure ProseDoc to Markdown and to plain text serializers
cites: [apps/desktop/src/lib/modules/noteText.ts, apps/desktop/src/lib/modules/noteExport.ts, apps/desktop/src/lib/platform/notes.ts, apps/desktop/src-tauri/src/notes.rs, apps/desktop/tests/unit/lib/modules/noteText.test.ts, apps/desktop/tests/unit/lib/modules/noteExport.test.ts]
stamp: ee425a46f06b
---

# Note text serializer

`toMarkdown` and `toPlain` turn a ProseDoc into text (`apps/desktop/src/lib/modules/noteText.ts:140`, `:173-175`). They are pure and feed the `.md` and `.txt` export, the clipboard, and the browser-preview search.

## Why this shape

Export and copy must match what the user sees, so the serializer works from the same JSON as the editor. Markdown escapes the characters that would change meaning; plain text uses `•`, `☐` and `☑` so checklists still read.

## Shape

- `escapeMd` escapes `\ * _ [ ]` (`apps/desktop/src/lib/modules/noteText.ts:3-5`); `escapeLeadingMd` escapes a leading `#`, `>` or `-` (`:7-9`).
- `applyMdMarks` wraps text per mark: code (with backtick count), bold, italic, strike, highlight as `==`, underline as `<u>`, link as Markdown link syntax (`:37-40`).
- Lists go through `renderList` with per-type prefixes (`:48-70`): `- `, `N. `, `- [x] `.
- Markdown links accept any `href` string; no scheme check happens here (`:22-24`). The HTML copy path does check (see below).
- Blocks join with a blank line and the result is trimmed (`:72-78`).
- Plain text: `renderPlainBlock` (`:169-171`) and `renderPlainInline` (`:144-149`); a rule becomes `───` (`:170-171`).
- Callers: `apps/desktop/src/lib/platform/notes.ts:5` and `:173` (the `.md` and `.txt` payload); `noteExport.ts` `copyAs` (`:95`, `:99`); `apps/desktop/src/lib/platform/notes.ts:132` (preview search).
- The Rust search (`apps/desktop/src-tauri/src/notes.rs:109-148`) uses its own `plain()`. The two must stay in step so search and preview agree.

## Connected to

- **owns:** the Markdown and plain-text rules.
- **owned-by:** none.
- **joins:** [notes-note-doc](notes-note-doc.md) (input shape); [notes-export](notes-export.md) (writes the output to disk); [notes-backend](notes-backend.md) (preview search).
- **looks-like-but-is-not:** `docToHtml` in `apps/desktop/src/lib/modules/noteExport.ts:80-82` is an HTML serializer for clipboard and PDF, not text.

## If you change this

- **Hits:** `noteText.ts`; `apps/desktop/tests/unit/lib/modules/noteText.test.ts:86`, `:104`, `:119`; `apps/desktop/tests/unit/lib/modules/noteExport.test.ts:44` (copy payloads); `notes.rs` `plain()` (search parity); [notes-export](notes-export.md) (the `.md`/`.txt` output changes).
- **Does not hit:** the HTML path (`docToHtml`), which is separate code with its own escaping.

## See

- Source: `apps/desktop/src/lib/modules/noteText.ts`
- Rules: `apps/desktop/AGENTS.md`
