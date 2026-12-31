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
    assert.equal(paperForLocale("not_a_valid_locale_!!!"), "a4");
});

test("availableFileFormats hides Word and PDF in browser preview", () => {
    assert.deepEqual(availableFileFormats(true), ["md", "txt", "docx", "pdf"]);
    assert.deepEqual(availableFileFormats(false), ["md", "txt"]);
});

test("copyAs writes Markdown and plain text", async () => {
    const texts: string[] = [];
    const clipboard = { writeText: async (t: string) => void texts.push(t) };
    assert.equal(await copyAs("markdown", DOC, undefined, clipboard), "Copied as Markdown");
    assert.equal(await copyAs("text", DOC, undefined, clipboard), "Copied as text");
    assert.ok(texts[0].startsWith("# Plan"));
    assert.ok(texts[1].includes("☑ Done"));
    await assert.rejects(() => copyAs("text", DOC, undefined, undefined), /Clipboard unavailable/);
});

test("a formatted copy carries HTML and text, or only text where the browser can't take both", async () => {
    const original = globalThis.ClipboardItem;
    const texts: string[] = [];
    const items: { data: Record<string, Blob> }[] = [];
    const clipboard = {
        writeText: async (t: string) => void texts.push(t),
        write: async (written: unknown[]) => void items.push(...(written as typeof items)),
    };
    try {
        globalThis.ClipboardItem = class {
            data: Record<string, Blob>;
            constructor(data: Record<string, Blob>) {
                this.data = data;
            }
        } as never;
        assert.equal(await copyAs("rich", DOC, "<p>Hi</p>", clipboard), "Copied with formatting");
        assert.equal(await items[0].data["text/html"].text(), "<p>Hi</p>");
        assert.ok((await items[0].data["text/plain"].text()).includes("☑ Done"));
        await copyAs("rich", DOC, undefined, clipboard);
        assert.ok((await items[1].data["text/html"].text()).includes("<h1>Plan</h1>"));
        assert.deepEqual(texts, []);

        globalThis.ClipboardItem = undefined as never;
        await copyAs("rich", DOC, "<p>Hi</p>", clipboard);
        assert.equal(items.length, 2);
        assert.ok(texts[0].includes("☑ Done"));
    } finally {
        globalThis.ClipboardItem = original;
    }
});

test("docToHtml converts headings, marks, and task lists safely", () => {
    const html = docToHtml(DOC);
    assert.ok(html.includes("<h1>Plan</h1>"));
    assert.ok(html.includes("<strong>Ship </strong>"));
    assert.ok(html.includes("<mark>notes</mark>"));
    assert.ok(html.includes('<input type="checkbox" checked>'));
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
                    { type: "text", text: "new", marks: [{ type: "a-mark-from-a-newer-wisp" }] },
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
    assert.ok(html.includes("</a>newbad<br>"));
    assert.ok(!html.includes("javascript:"));
    assert.ok(html.includes("<ul><li><p>b</p></li></ul>"));
    assert.ok(html.includes("<ol><li><p>o</p></li></ol>"));
    assert.ok(html.includes("<blockquote><p>q</p></blockquote>"));
    assert.ok(html.includes("<pre><code>x &lt; y</code></pre>"));
    assert.ok(html.includes("<hr>"));
    assert.ok(html.includes("fallback"));
});
