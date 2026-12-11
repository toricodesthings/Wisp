import { test } from "node:test";
import assert from "node:assert/strict";
import { activeLineIndex, canFetchLyrics, parseLrc } from "../../../../src/lib/modules/lyrics.ts";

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

test("canFetchLyrics skips browser/video sessions without an album, long videos, and missing metadata", () => {
    const base = { title: "Blinding Lights", artist: "The Weeknd", album: "After Hours", durationMs: 200_000 };
    assert.equal(canFetchLyrics({ ...base, sourceApp: "Spotify.exe" }), true);
    assert.equal(canFetchLyrics({ ...base, album: "", sourceApp: "Spotify.exe" }), true);
    assert.equal(canFetchLyrics({ ...base, sourceApp: "Brave.Q2QWMSZVYIYG73" }), true);
    assert.equal(
        canFetchLyrics({
            title: "I Built a Desk in 24 Hours",
            artist: "Maker Channel",
            album: "",
            durationMs: 600_000,
            sourceApp: "Brave.Q2QWMSZVYIYG73",
        }),
        false,
    );
    assert.equal(canFetchLyrics({ ...base, album: "", sourceApp: "vlc.exe" }), false);
    assert.equal(canFetchLyrics({ ...base, durationMs: 45 * 60_000, sourceApp: "Spotify.exe" }), false);
    assert.equal(canFetchLyrics({ ...base, artist: "" }), false);
    assert.equal(canFetchLyrics({ ...base, title: "   " }), false);
});

test("parseLrc handles timestamps without fraction and trailing blank line, and canFetchLyrics handles empty title/artist", () => {
    const lines = parseLrc("[00:05]First\n[00:20]\n");
    assert.deepEqual(lines, [{ timeMs: 5000, text: "First" }]);
    assert.equal(canFetchLyrics({ title: "  ", artist: "A", album: "", durationMs: 1000 }), false);
    assert.equal(canFetchLyrics({ title: "T", artist: "  ", album: "", durationMs: 1000 }), false);
    assert.equal(canFetchLyrics({ title: "T", artist: "A", album: "", durationMs: 1000 }), true);
});
