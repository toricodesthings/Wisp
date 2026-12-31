import { test } from "node:test";
import assert from "node:assert/strict";
import type { ProseDoc } from "../../../../src/lib/modules/notes.ts";
import { toMarkdown, toPlain } from "../../../../src/lib/modules/noteText.ts";

const FULL_DOC: ProseDoc = {
    type: "doc",
    content: [
        { type: "heading", attrs: { level: 1 }, content: [{ type: "text", text: "Wisp 1.2 plan" }] },
        {
            type: "paragraph",
            content: [
                { type: "text", text: "Keep it " },
                { type: "text", text: "bold", marks: [{ type: "bold" }] },
                { type: "text", text: ", " },
                { type: "text", text: "italic", marks: [{ type: "italic" }] },
                { type: "text", text: ", " },
                { type: "text", text: "strike", marks: [{ type: "strike" }] },
                { type: "text", text: ", " },
                { type: "text", text: "mark", marks: [{ type: "highlight" }] },
                { type: "text", text: ", " },
                { type: "text", text: "under", marks: [{ type: "underline" }] },
                { type: "text", text: ", " },
                { type: "text", text: "code", marks: [{ type: "code" }] },
                { type: "text", text: " and " },
                { type: "text", text: "link", marks: [{ type: "link", attrs: { href: "https://wisp.app" } }] },
                { type: "text", text: "." },
            ],
        },
        { type: "heading", attrs: { level: 2 }, content: [{ type: "text", text: "Checklist" }] },
        {
            type: "taskList",
            content: [
                {
                    type: "taskItem",
                    attrs: { checked: true },
                    content: [{ type: "paragraph", content: [{ type: "text", text: "Pick direction" }] }],
                },
                {
                    type: "taskItem",
                    attrs: { checked: false },
                    content: [{ type: "paragraph", content: [{ type: "text", text: "Ship notes" }] }],
                },
            ],
        },
        {
            type: "bulletList",
            content: [
                {
                    type: "listItem",
                    content: [
                        { type: "paragraph", content: [{ type: "text", text: "Top" }] },
                        {
                            type: "bulletList",
                            content: [
                                {
                                    type: "listItem",
                                    content: [{ type: "paragraph", content: [{ type: "text", text: "Nested" }] }],
                                },
                            ],
                        },
                    ],
                },
            ],
        },
        {
            type: "orderedList",
            content: [
                { type: "listItem", content: [{ type: "paragraph", content: [{ type: "text", text: "First" }] }] },
                { type: "listItem", content: [{ type: "paragraph", content: [{ type: "text", text: "Second" }] }] },
            ],
        },
        {
            type: "blockquote",
            content: [{ type: "paragraph", content: [{ type: "text", text: "Slow is smooth." }] }],
        },
        {
            type: "codeBlock",
            attrs: { language: "ts" },
            content: [{ type: "text", text: "const x = 1;" }],
        },
        { type: "horizontalRule" },
    ],
};

test("toMarkdown serialises every node and mark cleanly", () => {
    const md = toMarkdown(FULL_DOC);
    assert.equal(
        md,
        [
            "# Wisp 1.2 plan",
            "Keep it **bold**, *italic*, ~~strike~~, ==mark==, <u>under</u>, `code` and [link](https://wisp.app).",
            "## Checklist",
            "- [x] Pick direction\n- [ ] Ship notes",
            "- Top\n  - Nested",
            "1. First\n2. Second",
            "> Slow is smooth.",
            "```ts\nconst x = 1;\n```",
            "---",
        ].join("\n\n"),
    );
});

test("toMarkdown escapes special characters and line-leading syntax", () => {
    const doc: ProseDoc = {
        type: "doc",
        content: [
            { type: "paragraph", content: [{ type: "text", text: "# Not a heading with *stars* and [brackets]" }] },
            { type: "paragraph", content: [{ type: "text", text: "> Not a quote" }] },
            { type: "paragraph", content: [{ type: "text", text: "- Not a list" }] },
        ],
    };
    assert.equal(
        toMarkdown(doc),
        ["\\# Not a heading with \\*stars\\* and \\[brackets\\]", "\\> Not a quote", "\\- Not a list"].join("\n\n"),
    );
});

test("toPlain serialises clean plain text with unicode bullets and checkboxes", () => {
    const txt = toPlain(FULL_DOC);
    assert.equal(
        txt,
        [
            "Wisp 1.2 plan",
            "Keep it bold, italic, strike, mark, under, code and link.",
            "Checklist",
            "☑ Pick direction\n☐ Ship notes",
            "• Top\n  • Nested",
            "1. First\n2. Second",
            "  Slow is smooth.",
            "const x = 1;",
            "───",
        ].join("\n\n"),
    );
});

test("toMarkdown and toPlain handle empty list items, nested paragraphs, hardBreaks, and unknown blocks", () => {
    const doc: ProseDoc = {
        type: "doc",
        content: [
            {
                type: "paragraph",
                content: [{ type: "text", text: "a" }, { type: "hardBreak" }, { type: "text", text: "b" }],
            },
            {
                type: "bulletList",
                content: [
                    { type: "listItem", content: [] },
                    {
                        type: "listItem",
                        content: [
                            { type: "paragraph", content: [{ type: "text", text: "first" }] },
                            { type: "paragraph", content: [{ type: "text", text: "second" }] },
                        ],
                    },
                ],
            },
            {
                type: "blockquote",
                content: [{ type: "paragraph" }, { type: "paragraph", content: [{ type: "text", text: "q" }] }],
            },
            { type: "customBlock", content: [{ type: "text", text: "raw" }] },
        ],
    };
    const md = toMarkdown(doc);
    assert.ok(md.includes("a  \nb"));
    assert.ok(md.includes("- \n- first\n  second"));
    assert.ok(md.endsWith(">\n>\n> q\n\nraw"), md);

    const plain = toPlain(doc);
    assert.ok(plain.includes("a\nb"));
    assert.ok(plain.includes("• \n• first\n  second"));
    assert.ok(plain.endsWith("raw"));
});

test("toMarkdown pads code that holds backticks and keeps the text of dead links and unknown marks", () => {
    const doc: ProseDoc = {
        type: "doc",
        content: [
            {
                type: "paragraph",
                content: [
                    { type: "text", text: "`code`", marks: [{ type: "code" }] },
                    { type: "text", text: "nolink", marks: [{ type: "link", attrs: {} }] },
                    { type: "text", text: " later", marks: [{ type: "a-mark-from-a-newer-wisp" }] },
                ],
            },
        ],
    };
    assert.equal(toMarkdown(doc), "`` `code` ``nolink later");
    assert.equal(toMarkdown(null), "");
    assert.equal(toPlain(null), "");
});
