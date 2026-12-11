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

test("paperForLocale falls back to a4 for malformed locale tags", () => {
    assert.equal(paperForLocale("not_a_valid_locale_!!!"), "a4");
    assert.ok(["letter", "a4"].includes(paperForLocale()));
});

test("docToHtml renders every mark, safe/unsafe links, lists, quotes, code, hr, and unknown nodes", () => {
    const rich: ProseDoc = {
        type: "doc",
        content: [
            {
                type: "paragraph",
                content: [
                    { type: "text", text: "i", marks: [{ type: "italic" }, { type: "underline" }, { type: "strike" }] },
                    { type: "text", text: "c", marks: [{ type: "code" }] },
                    { type: "text", text: "ok", marks: [{ type: "link", attrs: { href: "https://wisp.app" } }] },
                    { type: "text", text: "bad", marks: [{ type: "link", attrs: { href: "javascript:alert(1)" } }] },
                    { type: "hardBreak" },
                ],
            },
            {
                type: "bulletList",
                content: [
                    { type: "listItem", content: [{ type: "paragraph", content: [{ type: "text", text: "b" }] }] },
                ],
            },
            {
                type: "orderedList",
                content: [
                    { type: "listItem", content: [{ type: "paragraph", content: [{ type: "text", text: "o" }] }] },
                ],
            },
            { type: "blockquote", content: [{ type: "paragraph", content: [{ type: "text", text: "q" }] }] },
            { type: "codeBlock", content: [{ type: "text", text: "x < y" }] },
            { type: "horizontalRule" },
            { type: "customNode", content: [{ type: "text", text: "fallback" }] },
        ],
    };
    const html = docToHtml(rich);
    assert.ok(html.includes("<s><u><em>i</em></u></s>"));
    assert.ok(html.includes("<code>c</code>"));
    assert.ok(html.includes('<a href="https://wisp.app">ok</a>'));
    assert.ok(!html.includes("javascript:"));
    assert.ok(html.includes("<br>"));
    assert.ok(html.includes("<ul><li><p>b</p></li></ul>"));
    assert.ok(html.includes("<ol><li><p>o</p></li></ol>"));
    assert.ok(html.includes("<blockquote><p>q</p></blockquote>"));
    assert.ok(html.includes("<pre><code>x &lt; y</code></pre>"));
    assert.ok(html.includes("<hr>"));
    assert.ok(html.includes("fallback"));
});

test("copyAs uses ClipboardItem when available and throws when clipboard is missing", async () => {
    const origClip = globalThis.ClipboardItem;
    const written: unknown[] = [];
    globalThis.ClipboardItem = class {
        data: Record<string, Blob>;
        constructor(data: Record<string, Blob>) {
            this.data = data;
        }
    } as never;
    try {
        const msg = await copyAs("rich", DOC, "<p>Hi</p>", {
            writeText: async () => {},
            write: async (items) => {
                written.push(...items);
            },
        });
        assert.equal(msg, "Copied with formatting");
        assert.equal(written.length, 1);
    } finally {
        globalThis.ClipboardItem = origClip;
    }

    await assert.rejects(() => copyAs("text", DOC, undefined, undefined), /Clipboard unavailable/);
});
