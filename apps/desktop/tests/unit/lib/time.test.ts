import { test } from "node:test";
import assert from "node:assert/strict";
import {
    clockDate,
    clockText,
    dateLine,
    duration,
    parts,
    resolveHourFormat,
    shortDate,
    zoneLabel,
} from "../../../src/lib/time.ts";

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

test("parts respects explicit 12h and 24h overrides including midnight", () => {
    const afternoon = new Date(2026, 10, 26, 14, 32, 8);
    const midnight = new Date(2026, 10, 26, 0, 5, 0);

    const force24 = parts(afternoon, "en-US", "24h");
    assert.equal(force24.main, "14:32");
    assert.equal(force24.suffix, "");

    const midnight24 = parts(midnight, "en-US", "24h");
    assert.equal(midnight24.main, "00:05");
    assert.equal(midnight24.suffix, "");

    const force12 = parts(afternoon, "en-GB", "12h");
    assert.equal(force12.main, "2:32");
    assert.equal(force12.suffix, "pm");

    const midnight12 = parts(midnight, "en-GB", "12h");
    assert.equal(midnight12.main, "12:05");
    assert.equal(midnight12.suffix, "am");

    assert.equal(resolveHourFormat("auto", "en-US"), "12h");
    assert.equal(resolveHourFormat("auto", "en-GB"), "24h");
    assert.equal(resolveHourFormat("24h", "en-US"), "24h");
    assert.equal(resolveHourFormat("12h", "en-GB"), "12h");
});

test("dateLine, clockDate, shortDate and zoneLabel format cleanly", () => {
    const d = new Date(2026, 10, 26, 14, 32, 0);
    assert.equal(dateLine(d, "en-US"), "Thursday · 26 November");
    assert.equal(clockDate(d, "en-US"), "Thursday, 26 November");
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

test("formatter returns one shared instance per locale and options", async () => {
    const { formatter } = await import("../../../src/lib/time.ts");
    const a = formatter("en-US", { hour: "numeric", hourCycle: "h12" });
    assert.equal(a, formatter("en-US", { hour: "numeric", hourCycle: "h12" }));
    assert.notEqual(a, formatter("en-US", { hour: "numeric", hourCycle: "h23" }));
    assert.notEqual(a, formatter("fr-FR", { hour: "numeric", hourCycle: "h12" }));
});

test("resolveHourFormat and zoneLabel handle explicit and default formats", () => {
    assert.equal(resolveHourFormat("12h", "en-GB"), "12h");
    assert.equal(resolveHourFormat("24h", "en-US"), "24h");
    assert.equal(resolveHourFormat("auto", "en-US"), "12h");
    assert.equal(resolveHourFormat("auto", "en-GB"), "24h");
    assert.ok(zoneLabel(undefined, "en-US").includes("·"));
});
