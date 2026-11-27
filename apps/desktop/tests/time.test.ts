import { test } from "node:test";
import assert from "node:assert/strict";
import { clockText, dateLine, duration, parts, shortDate, zoneLabel } from "../src/lib/time.ts";

test("parts produces a lowercase suffix for 12-hour locales and none for 24-hour locales", () => {
    const d = new Date(2026, 10, 26, 14, 32, 8);
    const us = parts(d, "en-US");
    assert.equal(us.main, "2:32");
    assert.equal(us.suffix, "pm");
    assert.equal(us.seconds, "08");

    const gb = parts(d, "en-GB");
    assert.equal(gb.main, "14:32");
    assert.equal(gb.suffix, "");

    const fr = parts(d, "fr-FR");
    assert.equal(fr.suffix, "");
});

test("dateLine, shortDate and zoneLabel format cleanly", () => {
    const d = new Date(2026, 10, 26, 14, 32, 0);
    assert.equal(dateLine(d, "en-US"), "Thursday · 26 November");
    assert.equal(shortDate(d, "en-US"), "Thu 26");
    assert.equal(zoneLabel("America/Toronto", "en-US"), "Toronto · Eastern Time");
});

test("duration formats hours and minutes", () => {
    assert.equal(duration((2 * 60 + 6) * 60_000), "2 h 6 min");
    assert.equal(duration(25 * 60_000), "25 min");
    assert.equal(duration(120 * 60_000), "2 h");
});

test("clockText formats minutes, seconds and optional centiseconds", () => {
    assert.deepEqual(clockText((18 * 60 + 42) * 1000), { main: "18:42", centis: "" });
    assert.deepEqual(clockText((3 * 60 + 41) * 1000 + 274, { centis: true }), { main: "3:41", centis: ".27" });
    assert.deepEqual(clockText(3661_000), { main: "1:01:01", centis: "" });
});
