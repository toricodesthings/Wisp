import { test } from "node:test";
import assert from "node:assert/strict";
import { DEFAULTS, parse } from "../../../src/lib/settings.ts";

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

test("lyrics defaults to ask and round-trips ask, on and off", () => {
    assert.equal(DEFAULTS.lyrics, "ask");
    for (const mode of ["ask", "on", "off"]) assert.equal(parse(JSON.stringify({ lyrics: mode })).lyrics, mode);
    assert.equal(parse(JSON.stringify({ lyrics: "maybe" })).lyrics, "ask");
});

test("currency defaults to USD, parses supported codes, and falls back on invalid values", () => {
    assert.equal(DEFAULTS.currency, "USD");
    for (const code of ["USD", "CAD", "EUR", "GBP", "JPY", "AUD", "CHF"]) {
        assert.equal(parse(JSON.stringify({ currency: code })).currency, code);
    }
    assert.equal(parse(JSON.stringify({ currency: "BTC" })).currency, "USD");
    assert.equal(parse(JSON.stringify({ currency: 123 })).currency, "USD");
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
    assert.equal(parse(null).lastSpeedTest, null);
});

test("cpuTemperature defaults on and keeps only a boolean", () => {
    assert.equal(parse(null).cpuTemperature, true);
    assert.equal(parse(JSON.stringify({ cpuTemperature: false })).cpuTemperature, false);
    assert.equal(parse(JSON.stringify({ cpuTemperature: "no" })).cpuTemperature, true);
});

test("notesShelf defaults on and keeps only a boolean", () => {
    assert.equal(parse(null).notesShelf, true);
    assert.equal(parse(JSON.stringify({ notesShelf: false })).notesShelf, false);
    assert.equal(parse(JSON.stringify({ notesShelf: "no" })).notesShelf, true);
});

test("face keeps known params clamped to their range and drops the rest", () => {
    const face = parse(JSON.stringify({ face: { open: 5, glow: 0.7, blink: 1, gazeX: 0.5, smile: "big" } })).face;
    assert.deepEqual(face, { open: 1, glow: 0.7 });
    assert.deepEqual(parse(JSON.stringify({ face: 3 })).face, {});
});

test("a face value at Neutral is dropped, so an untouched face stays empty", async () => {
    const { withFace } = await import("../../../src/lib/mascot/face.ts");
    assert.deepEqual(withFace({}, "open", 0.85), {});
    assert.deepEqual(withFace({ open: 0.5 }, "open", 0.851), {});
    assert.deepEqual(withFace({ open: 0.5 }, "glow", 1.3), { open: 0.5, glow: 1.3 });
});

test("parse accepts every valid enum option and speed fallback where", () => {
    const s = parse(
        JSON.stringify({
            layout: "vertical",
            calm: "on",
            weather: "on",
            tempUnit: "fahrenheit",
            timerPreset: 10.4,
            live: false,
            matchAccent: true,
            lastSpeedTest: { down: 100, up: 50, ping: 10, jitter: 2, at: 1 },
        }),
    );
    assert.equal(s.layout, "vertical");
    assert.equal(s.calm, "on");
    assert.equal(s.weather, "on");
    assert.equal(s.tempUnit, "fahrenheit");
    assert.equal(s.timerPreset, 10);
    assert.equal(s.live, false);
    assert.equal(s.matchAccent, true);
    assert.equal(s.lastSpeedTest?.where, "Cloudflare");

    const s2 = parse(JSON.stringify({ calm: "off", weather: "off", tempUnit: "celsius", timerPreset: -5 }));
    assert.equal(s2.calm, "off");
    assert.equal(s2.weather, "off");
    assert.equal(s2.tempUnit, "celsius");
    assert.equal(s2.timerPreset, DEFAULTS.timerPreset);
});

test("autoUpdate defaults off and keeps only a boolean", () => {
    assert.equal(parse(null).autoUpdate, false);
    assert.equal(parse(JSON.stringify({ autoUpdate: true })).autoUpdate, true);
    assert.equal(parse(JSON.stringify({ autoUpdate: "yes" })).autoUpdate, false);
});
