import { test } from "node:test";
import assert from "node:assert/strict";
import { newMeta, type ProseDoc } from "../../../../src/lib/modules/notes.ts";
import {
    filterHeader,
    filterNotes,
    highlightSegments,
    inkCounts,
    todoPreview,
    viewOf,
} from "../../../../src/lib/modules/notesView.ts";

test("viewOf returns closed with zero notes and lets board win when notes exist", () => {
    assert.equal(viewOf({ shelf: true, count: 0, board: false }), "closed");
    assert.equal(viewOf({ shelf: true, count: 0, board: true }), "closed");
    assert.equal(viewOf({ shelf: true, count: 3, board: false }), "desk");
    assert.equal(viewOf({ shelf: false, count: 3, board: false }), "closed");
    assert.equal(viewOf({ shelf: false, count: 3, board: true }), "board");
});

test("inkCounts tallies each ink and filterHeader uses custom ink names", () => {
    const notes = [newMeta("blue", 1, "1"), newMeta("blue", 2, "2"), newMeta("green", 3, "3"), newMeta(null, 4, "4")];
    const counts = inkCounts(notes);
    assert.equal(counts.all, 4);
    assert.equal(counts.blue, 2);
    assert.equal(counts.green, 1);
    assert.equal(counts.yellow, 0);

    assert.equal(filterHeader("blue", { blue: "Work" }, 2), "Work · 2 notes");
    assert.equal(filterHeader("green", {}, 1), "Green · 1 note");
    assert.equal(filterHeader("all", { blue: "Work" }, 4), "");
});

test("highlightSegments splits case-insensitive matches safely without HTML", () => {
    assert.deepEqual(highlightSegments("Lemon pasta with lemon zest", "lemon"), [
        { text: "Lemon", hit: true },
        { text: " pasta with ", hit: false },
        { text: "lemon", hit: true },
        { text: " zest", hit: false },
    ]);
    assert.deepEqual(highlightSegments("<b>safe</b>", "safe"), [
        { text: "<b>", hit: false },
        { text: "safe", hit: true },
        { text: "</b>", hit: false },
    ]);
});

test("todoPreview extracts at most five checklist items", () => {
    const doc: ProseDoc = {
        type: "doc",
        content: [
            { type: "heading", attrs: { level: 1 }, content: [{ type: "text", text: "Groceries" }] },
            {
                type: "taskList",
                content: ["A", "B", "C", "D", "E", "F"].map((t, i) => ({
                    type: "taskItem",
                    attrs: { checked: i % 2 === 0 },
                    content: [{ type: "paragraph", content: [{ type: "text", text: t }] }],
                })),
            },
        ],
    };
    const items = todoPreview(doc, 5);
    assert.equal(items.length, 5);
    assert.deepEqual(items[0], { text: "A", checked: true });
    assert.deepEqual(items[1], { text: "B", checked: false });
});

test("filterNotes filters by ink, search query, and hit ids while keeping pinned first", () => {
    const a = { ...newMeta("blue", 1, "a"), title: "Alpha", snippet: "first", pinned: false };
    const b = { ...newMeta("blue", 2, "b"), title: "Beta", snippet: "second", pinned: true };
    const c = { ...newMeta("green", 3, "c"), title: "Gamma", snippet: "alpha note", pinned: false };

    assert.deepEqual(
        filterNotes([a, b, c], "blue", "", new Set()).map((n) => n.id),
        ["b", "a"],
    );
    assert.deepEqual(
        filterNotes([a, b, c], "all", "alpha", new Set()).map((n) => n.id),
        ["a", "c"],
    );
    assert.deepEqual(
        filterNotes([a, b, c], "all", "zzz", new Set(["b"])).map((n) => n.id),
        ["b"],
    );
});

test("highlightSegments and todoPreview handle empty strings, missing content, and trailing non-hits", () => {
    assert.deepEqual(highlightSegments("", "a"), []);
    assert.deepEqual(highlightSegments("hello", "   "), [{ text: "hello", hit: false }]);
    assert.deepEqual(highlightSegments("hello world", "lo"), [
        { text: "hel", hit: false },
        { text: "lo", hit: true },
        { text: " world", hit: false },
    ]);
    assert.deepEqual(todoPreview(undefined), []);
    assert.deepEqual(todoPreview({ type: "doc", content: [{ type: "taskItem" }] }), [{ text: "", checked: false }]);
});
