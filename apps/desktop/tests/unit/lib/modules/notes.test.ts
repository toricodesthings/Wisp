import { test } from "node:test";
import assert from "node:assert/strict";
import {
    emptyDoc,
    fileName,
    inkLabel,
    inkVar,
    isBlank,
    newMeta,
    ordered,
    parseIndex,
    relativeTime,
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

test("inkVar, snippetOf text nodes, and relativeTime across all time buckets", () => {
    assert.equal(inkVar("blue"), "var(--note-blue)");
    assert.equal(inkVar(null), "var(--ink-muted)");

    const doc: ProseDoc = {
        type: "doc",
        content: [
            { type: "heading", attrs: { level: 1 }, content: [{ type: "text", text: "Title" }] },
            { type: "text", text: "Loose text" },
            { type: "blockquote", content: [{ type: "paragraph", content: [{ type: "text", text: "Quoted" }] }] },
        ],
    };
    assert.equal(snippetOf(doc), "Loose text Quoted");

    const now = new Date(2026, 5, 15, 14, 0, 0).getTime();
    assert.equal(relativeTime(0, now), "");
    assert.equal(relativeTime(now - 20_000, now), "Just now");
    assert.equal(relativeTime(now - 5 * 60_000, now), "5 min ago");
    assert.ok(relativeTime(now - 3 * 3_600_000, now).length > 0);
    assert.equal(relativeTime(now - 24 * 3_600_000, now), "Yesterday");
    assert.ok(relativeTime(now - 3 * 86_400_000, now).length > 0);
    assert.ok(relativeTime(now - 20 * 86_400_000, now).length > 0);
});

test("parseIndex handles malformed JSON, non-object roots, invalid entries, and missing fields", () => {
    assert.deepEqual(parseIndex(null).notes, []);
    assert.deepEqual(parseIndex("{bad").notes, []);
    assert.deepEqual(parseIndex("42").notes, []);
    const idx = parseIndex(
        JSON.stringify({
            inks: { blue: "  Work  ", green: "   ", yellow: 123 },
            notes: [
                null,
                "bad",
                { id: "" },
                { id: "a", ink: "invalid", pinned: 1, created: "x", updated: Number.NaN, title: 5, snippet: null },
            ],
            recent: ["a", "ghost", "a", 123],
        }),
    );
    assert.deepEqual(idx.inks, { blue: "Work" });
    assert.equal(idx.notes.length, 1);
    assert.equal(idx.notes[0].ink, null);
    assert.equal(idx.notes[0].created, 0);
    assert.equal(idx.notes[0].updated, 0);
    assert.equal(idx.notes[0].title, "");
    assert.equal(idx.notes[0].snippet, "");
    assert.deepEqual(idx.recent, ["a"]);

    assert.equal(titleOf(null), "");
    assert.equal(snippetOf(null), "");
    assert.equal(isBlank(null), true);
    assert.deepEqual(
        reorder(idx.notes, "missing", 0).map((n) => n.id),
        ["a"],
    );
    assert.equal(fileName("///"), "Untitled");
});
