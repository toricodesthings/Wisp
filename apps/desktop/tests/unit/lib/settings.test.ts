import { test } from "node:test";
import assert from "node:assert/strict";
import { CURRENCIES, DEFAULTS, parse, type Settings } from "../../../src/lib/settings.ts";
import { TINTS } from "../../../src/lib/mascot/rig.ts";

const CHOICES = {
    layout: ["horizon", "vertical"],
    glass: ["mica", "solid"],
    clockFace: ["digital", "analog"],
    clockFormat: ["auto", "12h", "24h"],
    calm: ["system", "on", "off"],
    weather: ["ask", "on", "off"],
    lyrics: ["ask", "on", "off"],
    tempUnit: ["auto", "celsius", "fahrenheit"],
    currency: CURRENCIES,
    tint: Object.keys(TINTS),
} satisfies Partial<Record<keyof Settings, readonly string[]>>;
const SWITCHES = (Object.keys(DEFAULTS) as (keyof Settings)[]).filter((key) => typeof DEFAULTS[key] === "boolean");
const stored = (key: keyof Settings, value: unknown) => parse(JSON.stringify({ [key]: value }))[key];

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

test("every choice survives a restart, and an unknown one falls back to the default", () => {
    for (const key of Object.keys(CHOICES) as (keyof typeof CHOICES)[]) {
        for (const choice of CHOICES[key]) assert.equal(stored(key, choice), choice, key);
        for (const junk of ["bogus", 123, null]) assert.equal(stored(key, junk), DEFAULTS[key], key);
    }
});

test("every switch keeps on and off, and ignores anything but a boolean", () => {
    for (const key of SWITCHES) {
        for (const on of [true, false]) assert.equal(stored(key, on), on, key);
        assert.equal(stored(key, "yes"), DEFAULTS[key], key);
    }
});

test("weather, lyrics and updates wait for an opt-in", () => {
    assert.deepEqual([DEFAULTS.weather, DEFAULTS.lyrics, DEFAULTS.autoUpdate], ["ask", "ask", false]);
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

test("the timer preset is stored in whole minutes", () => {
    assert.equal(stored("timerPreset", 10.4), 10);
});

test("an old Sleep at night choice carries over to Sleep when idle", () => {
    assert.equal(parse(JSON.stringify({ sleepAtNight: false })).sleepWhenIdle, false);
    assert.equal(parse(JSON.stringify({ sleepAtNight: false, sleepWhenIdle: true })).sleepWhenIdle, true);
});

test("pageOrder drops unknown and duplicate ids and appends missing ones; pagesOff never holds clock or weather", () => {
    assert.deepEqual(parse(JSON.stringify({ pageOrder: ["finance", "x", "finance", "clock"] })).pageOrder, [
        "finance",
        "clock",
        "weather",
        "music",
        "system",
        "notes",
    ]);
    assert.deepEqual(parse(JSON.stringify({ pageOrder: "nope" })).pageOrder, DEFAULTS.pageOrder);
    assert.deepEqual(parse(JSON.stringify({ pagesOff: ["clock", "weather", "music", "music", "?"] })).pagesOff, [
        "music",
    ]);
});

test("lastSpeedTest needs every figure to be a non-negative number", () => {
    const ok = { down: 487, up: 41.8, ping: 13, jitter: 2, at: 1, where: "Cloudflare · Toronto" };
    assert.deepEqual(parse(JSON.stringify({ lastSpeedTest: ok })).lastSpeedTest, ok);
    assert.equal(parse(JSON.stringify({ lastSpeedTest: { ...ok, up: -1 } })).lastSpeedTest, null);
    assert.equal(parse(JSON.stringify({ lastSpeedTest: { ...ok, ping: "13" } })).lastSpeedTest, null);
    const { where: _, ...unnamed } = ok;
    assert.equal(parse(JSON.stringify({ lastSpeedTest: unnamed })).lastSpeedTest?.where, "Cloudflare");
});

test("face keeps known params clamped to their range and drops the rest", () => {
    const face = parse(JSON.stringify({ face: { open: 5, glow: 0.7, blink: 1, gazeX: 0.5, smile: "big" } })).face;
    assert.deepEqual(face, { open: 1, glow: 0.7 });
    assert.deepEqual(parse(JSON.stringify({ face: 3 })).face, {});
});
