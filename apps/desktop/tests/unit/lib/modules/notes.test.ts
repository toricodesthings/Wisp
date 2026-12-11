import { test } from "node:test";
import assert from "node:assert/strict";
import {
    emptyDoc,
    fileName,
    inkLabel,
    isBlank,
    newMeta,
    ordered,
    parseIndex,
    reorder,
    snippetOf,
    titleOf,
    touchRecent,
    type ProseDoc,
} from "../../../../src/lib/modules/notes.ts";

test("isBlank is true for an empty Title and false for text or an empty checklist item", () => {
    assert.equal(isBlank(emptyDoc()), true);
    assert.equal(
        isBlank({
            type: "doc",
            content: [{ type: "heading", attrs: { level: 1 }, content: [{ type: "text", text: "   " }] }],
        }),
        true,
    );
    assert.equal(
        isBlank({
            type: "doc",
            content: [
                { type: "heading", attrs: { level: 1 } },
                { type: "taskList", content: [{ type: "taskItem", attrs: { checked: false } }] },
            ],
        }),
        false,
    );
    assert.equal(
        isBlank({
            type: "doc",
            content: [{ type: "paragraph", content: [{ type: "text", text: "Hi" }] }],
        }),
        false,
    );
});

test("titleOf and snippetOf extract first block and body preview within limits", () => {
    const doc: ProseDoc = {
        type: "doc",
        content: [
            { type: "heading", attrs: { level: 1 }, content: [{ type: "text", text: "Wisp 1.2 plan" }] },
            { type: "paragraph", content: [{ type: "text", text: "Ship notes before the holidays." }] },
            { type: "paragraph", content: [{ type: "text", text: "Keep it small and calm." }] },
        ],
    };
    assert.equal(titleOf(doc), "Wisp 1.2 plan");
    assert.equal(snippetOf(doc), "Ship notes before the holidays. Keep it small and calm.");
});

test("ordered keeps pinned notes first and preserves relative order", () => {
    const a = { ...newMeta("yellow", 1, "a"), pinned: false };
    const b = { ...newMeta("blue", 2, "b"), pinned: true };
    const c = { ...newMeta("green", 3, "c"), pinned: false };
    const d = { ...newMeta("pink", 4, "d"), pinned: true };
    assert.deepEqual(
        ordered([a, b, c, d]).map((n) => n.id),
        ["b", "d", "a", "c"],
    );
});

test("reorder moves a note by id and clamps out-of-range targets", () => {
    const list = ["a", "b", "c"].map((id, i) => newMeta("yellow", i, id));
    assert.deepEqual(
        reorder(list, "c", 0).map((n) => n.id),
        ["c", "a", "b"],
    );
    assert.deepEqual(
        reorder(list, "a", 99).map((n) => n.id),
        ["b", "c", "a"],
    );
    assert.deepEqual(
        reorder(list, "missing", 0).map((n) => n.id),
        ["a", "b", "c"],
    );
});

test("touchRecent keeps newest first, dedupes and caps at 3", () => {
    assert.deepEqual(touchRecent(["a", "b", "c"], "d"), ["d", "a", "b"]);
    assert.deepEqual(touchRecent(["a", "b", "c"], "b"), ["b", "a", "c"]);
    assert.deepEqual(touchRecent([], "a"), ["a"]);
});

test("inkLabel prefers custom ink names and falls back to colour words", () => {
    assert.equal(inkLabel({ blue: "Work" }, "blue"), "Work");
    assert.equal(inkLabel({}, "orange"), "Orange");
    assert.equal(inkLabel({}, null), "No ink");
});

test("fileName strips reserved characters, collapses spaces and falls back to Untitled", () => {
    assert.equal(fileName('Plan: <v1> / "final"? *yes*|no\t\n'), "Plan v1 final yesno");
    assert.equal(fileName("   ///   "), "Untitled");
    assert.equal(fileName("a".repeat(100)).length, 80);
});

test("parseIndex handles malformed JSON and filters unknown recent ids", () => {
    assert.deepEqual(parseIndex("not json"), { v: 1, inks: {}, notes: [], recent: [] });
    const parsed = parseIndex(
        JSON.stringify({
            v: 1,
            inks: { blue: "Work", fake: "Ignored" },
            notes: [{ id: "n1", ink: "blue", pinned: true, created: 1, updated: 2, title: "T", snippet: "S" }],
            recent: ["n1", "ghost", "n1"],
        }),
    );
    assert.deepEqual(parsed.inks, { blue: "Work" });
    assert.deepEqual(parsed.recent, ["n1"]);
});
