import { test } from "node:test";
import assert from "node:assert/strict";
import type { ProseDoc } from "../../../../src/lib/modules/notes.ts";
import { availableFileFormats, copyAs, docToHtml, paperForLocale } from "../../../../src/lib/modules/noteExport.ts";

const DOC: ProseDoc = {
    type: "doc",
    content: [
        { type: "heading", attrs: { level: 1 }, content: [{ type: "text", text: "Plan" }] },
        {
            type: "paragraph",
            content: [
                { type: "text", text: "Ship ", marks: [{ type: "bold" }] },
                { type: "text", text: "notes", marks: [{ type: "highlight" }] },
            ],
        },
        {
            type: "taskList",
            content: [
                {
                    type: "taskItem",
                    attrs: { checked: true },
                    content: [{ type: "paragraph", content: [{ type: "text", text: "Done" }] }],
                },
            ],
        },
    ],
};

test("paperForLocale picks letter for Americas/PH regions and a4 elsewhere", () => {
    assert.equal(paperForLocale("en-US"), "letter");
    assert.equal(paperForLocale("en-CA"), "letter");
    assert.equal(paperForLocale("es-MX"), "letter");
    assert.equal(paperForLocale("en-GB"), "a4");
    assert.equal(paperForLocale("de-DE"), "a4");
    assert.equal(paperForLocale("ja-JP"), "a4");
});

test("availableFileFormats hides Word and PDF in browser preview", () => {
    assert.deepEqual(availableFileFormats(true), ["md", "txt", "docx", "pdf"]);
    assert.deepEqual(availableFileFormats(false), ["md", "txt"]);
});

test("copyAs writes Markdown, plain text, and rich payloads to clipboard", async () => {
    const texts: string[] = [];
    const richWrites: unknown[][] = [];
    const fakeClipboard = {
        writeText: async (t: string) => {
            texts.push(t);
        },
        write: async (items: unknown[]) => {
            richWrites.push(items);
        },
    };

    const mdMsg = await copyAs("markdown", DOC, undefined, fakeClipboard);
    assert.equal(mdMsg, "Copied as Markdown");
    assert.ok(texts[0].startsWith("# Plan"));

    const txtMsg = await copyAs("text", DOC, undefined, fakeClipboard);
    assert.equal(txtMsg, "Copied as text");
    assert.ok(texts[1].includes("☑ Done"));

    const richMsg = await copyAs("rich", DOC, "<p>Hi</p>", fakeClipboard);
    assert.equal(richMsg, "Copied with formatting");
    // In Node without ClipboardItem global, rich falls back to writeText; with ClipboardItem it calls write.
    assert.ok(richWrites.length === 1 || texts.length === 3);
});

test("docToHtml converts headings, marks, and task lists safely", () => {
    const html = docToHtml(DOC);
    assert.ok(html.includes("<h1>Plan</h1>"));
    assert.ok(html.includes("<strong>Ship </strong>"));
    assert.ok(html.includes("<mark>notes</mark>"));
    assert.ok(html.includes('<input type="checkbox" checked>'));
});
