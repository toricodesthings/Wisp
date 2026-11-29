import { test } from "node:test";
import assert from "node:assert/strict";
import { DEFAULTS, parse } from "../src/lib/settings.ts";

test("null, bad JSON and non-objects return defaults", () => {
    assert.deepEqual(parse(null), DEFAULTS);
    assert.deepEqual(parse("not json"), DEFAULTS);
    assert.deepEqual(parse("42"), DEFAULTS);
    assert.deepEqual(parse("null"), DEFAULTS);
});

test("partial input merges onto defaults and drops wrong types", () => {
    const out = parse(
        JSON.stringify({
            layout: "vertical",
            follow: "yes",
            calm: "on",
            timerPreset: -5,
            tempUnit: "kelvin",
            tint: "toString",
            extra: 123,
        }),
    );
    assert.deepEqual(out, { ...DEFAULTS, layout: "vertical", calm: "on" });
    assert.ok(!("extra" in out));
});

test("place requires a non-empty name and finite coordinates", () => {
    assert.deepEqual(parse(JSON.stringify({ place: { name: "Toronto", lat: 43.65, lon: -79.38 } })).place, {
        name: "Toronto",
        lat: 43.65,
        lon: -79.38,
    });
    assert.equal(parse(JSON.stringify({ place: { name: "", lat: 43.65, lon: -79.38 } })).place, null);
    assert.equal(parse(JSON.stringify({ place: { name: "Nowhere", lat: 999, lon: 0 } })).place, null);
    assert.equal(parse(JSON.stringify({ place: { name: "Bad", lat: "43", lon: -79 } })).place, null);
});

test("eyes start icy blue and keep any known tint", () => {
    assert.equal(DEFAULTS.tint, "frost");
    assert.equal(DEFAULTS.matchAccent, true);
    assert.equal(parse(JSON.stringify({ tint: "sakura" })).tint, "sakura");
});

test("an old Sleep at night choice carries over to Sleep when idle", () => {
    assert.equal(parse(JSON.stringify({ sleepAtNight: false })).sleepWhenIdle, false);
    assert.equal(parse(JSON.stringify({ sleepAtNight: false, sleepWhenIdle: true })).sleepWhenIdle, true);
});

test("clockFace defaults to digital, parses analog, and falls back on invalid values", () => {
    assert.equal(DEFAULTS.clockFace, "digital");
    assert.equal(parse(JSON.stringify({ clockFace: "analog" })).clockFace, "analog");
    assert.equal(parse(JSON.stringify({ clockFace: "sundial" })).clockFace, "digital");
});

test("clockFormat defaults to auto, parses 12h and 24h, and falls back on invalid values", () => {
    assert.equal(DEFAULTS.clockFormat, "auto");
    assert.equal(parse(JSON.stringify({ clockFormat: "12h" })).clockFormat, "12h");
    assert.equal(parse(JSON.stringify({ clockFormat: "24h" })).clockFormat, "24h");
    assert.equal(parse(JSON.stringify({ clockFormat: "military" })).clockFormat, "auto");
});

test("glass defaults to mica, parses solid, and falls back on invalid values", () => {
    assert.equal(DEFAULTS.glass, "mica");
    assert.equal(parse(JSON.stringify({ glass: "solid" })).glass, "solid");
    assert.equal(parse(JSON.stringify({ glass: "acrylic" })).glass, "mica");
});
