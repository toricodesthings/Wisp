import { test } from "node:test";
import assert from "node:assert/strict";
import { activeLineIndex, parseLrc } from "../src/lib/modules/lyrics.ts";

test("parseLrc reads 2 and 3 digit fractions and multi-timestamp lines", () => {
    const lines = parseLrc("[00:01.50]a\n[00:02.500]b\n[01:10.00][02:20.00]Chorus");
    assert.deepEqual(
        lines.map((l) => [l.timeMs, l.text]),
        [
            [1500, "a"],
            [2500, "b"],
            [70_000, "Chorus"],
            [140_000, "Chorus"],
        ],
    );
});

test("parseLrc applies [offset] in both directions and ignores other tags", () => {
    assert.equal(parseLrc("[ti:x]\n[offset:+500]\n[00:02.00]a")[0].timeMs, 1500);
    assert.equal(parseLrc("[offset:-500]\n[00:02.00]a")[0].timeMs, 2500);
});

test("parseLrc marks long instrumental gaps and a late first line with a note", () => {
    const gap = parseLrc("[00:01.00]a\n[00:05.00]\n[00:30.00]b");
    assert.deepEqual(
        gap.map((l) => l.text),
        ["a", "♪", "b"],
    );
    assert.equal(parseLrc("[00:20.00]late")[0].text, "♪");
    assert.deepEqual(
        parseLrc("[00:01.00]a\n[00:03.00]\n[00:04.00]b").map((l) => l.text),
        ["a", "b"],
    );
});

test("activeLineIndex finds the line being sung", () => {
    const lines = parseLrc("[00:01.00]a\n[00:02.00]b\n[00:03.00]c");
    assert.equal(activeLineIndex(lines, 0), -1);
    assert.equal(activeLineIndex(lines, 1000), 0);
    assert.equal(activeLineIndex(lines, 2999), 1);
    assert.equal(activeLineIndex(lines, 99_999), 2);
    assert.equal(activeLineIndex([], 5), -1);
});
