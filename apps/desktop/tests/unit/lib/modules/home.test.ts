import { test } from "node:test";
import assert from "node:assert/strict";
import {
    DIAL_CX,
    DIAL_CY,
    MAX_RING_LAPS,
    arcPath,
    crestGeometry,
    polar,
    stopwatchRingGeometry,
    timerRingGeometry,
    weatherRingGeometry,
    weatherWash,
} from "../../../../src/lib/modules/home.ts";

test("polar hits 12 o'clock at 0 deg and 3 o'clock at 90 deg", () => {
    assert.deepEqual(polar(DIAL_CX, DIAL_CY, 20, 0), [DIAL_CX, DIAL_CY - 20]);
    assert.deepEqual(polar(DIAL_CX, DIAL_CY, 20, 90), [DIAL_CX + 20, DIAL_CY]);
});

test("timerRingGeometry returns 270 deg when ready, clamps running sweep, and has 12 ticks", () => {
    const ready = timerRingGeometry("ready", 1);
    assert.equal(ready.sweep, 270);
    assert.equal(ready.ticks.length, 12);

    const low = timerRingGeometry("running", 0.001);
    assert.equal(low.sweep, 12);

    const high = timerRingGeometry("running", 1);
    assert.equal(high.sweep, 352);

    const mid = timerRingGeometry("paused", 0.5);
    assert.equal(mid.sweep, 180);
});

test("stopwatchRingGeometry marks best lap, caps at MAX_RING_LAPS, and handles 0 laps", () => {
    const laps = [62_400, 58_100, 65_900];
    const g = stopwatchRingGeometry(laps, 41_200, 58_100);
    assert.equal(g.segments.length, 3);
    assert.deepEqual(
        g.segments.map((s) => s.best),
        [false, true, false],
    );
    assert.ok(g.liveArc.startsWith("M"));
    assert.ok(g.tip !== null);

    const many = Array.from({ length: 12 }, (_, i) => 10_000 + i * 500);
    const capped = stopwatchRingGeometry(many, 5_000, 10_000);
    assert.equal(capped.segments.length, MAX_RING_LAPS);

    const idle = stopwatchRingGeometry([], 0, null);
    assert.equal(idle.segments.length, 0);
    assert.equal(idle.liveArc, "");
    assert.equal(idle.tip, null);

    const lap1 = stopwatchRingGeometry([], 20_000, null);
    assert.equal(lap1.segments.length, 0);
    assert.ok(lap1.liveArc.startsWith("M"));
    assert.ok(lap1.tip !== null);
});

test("weatherRingGeometry maps lo/mid/hi across -125..+125 and stays finite when lo === hi", () => {
    const atLo = weatherRingGeometry(2, 2, 12);
    assert.ok(atLo.nowAngle < -110 && atLo.nowAngle >= -125);

    const atMid = weatherRingGeometry(7, 2, 12);
    assert.equal(atMid.nowAngle, 0);

    const atHi = weatherRingGeometry(12, 2, 12);
    assert.ok(atHi.nowAngle > 110 && atHi.nowAngle <= 125);

    const flat = weatherRingGeometry(5, 5, 5);
    assert.equal(flat.nowAngle, 0);
    assert.ok(Number.isFinite(flat.nowPoint[0]) && Number.isFinite(flat.nowPoint[1]));
});

test("crestGeometry flips night correctly and clamps nowAngle within [-58, +58]", () => {
    const rise = 7.2;
    const set = 16.73;

    const day = crestGeometry(14.5, rise, set);
    assert.equal(day.night, false);
    assert.ok(day.nowAngle >= -58 && day.nowAngle <= 58);

    const evening = crestGeometry(23.58, rise, set);
    assert.equal(evening.night, true);
    assert.ok(evening.nowAngle >= -58 && evening.nowAngle <= 58);

    const postMidnight = crestGeometry(1.5, rise, set);
    assert.equal(postMidnight.night, true);
    assert.ok(postMidnight.nowAngle >= -58 && postMidnight.nowAngle <= 58);
    assert.ok(postMidnight.nowAngle > evening.nowAngle);

    assert.equal(weatherWash("rain"), "var(--wx-rain)");
    assert.equal(weatherWash("snow"), "var(--wx-snow)");
    assert.equal(weatherWash("cloud"), "var(--atmos-fog)");
    assert.equal(weatherWash("sun"), "var(--wx-sun)");
});

test("home geometry edge cases cover empty stopwatch, degenerate ranges, night crest, and weatherWash", () => {
    assert.equal(stopwatchRingGeometry([], 0, null).tip, null);
    assert.equal(stopwatchRingGeometry([0, 0], 0, 0).segments.length, 2);
    assert.equal(weatherRingGeometry(20, 20, 20).pct, 0.5);
    assert.equal(crestGeometry(2, 6, 20).night, true);
    assert.equal(crestGeometry(22, 6, 20).night, true);
    assert.equal(crestGeometry(12, 6, 20).night, false);
    assert.ok(arcPath(34, 34, 28, 90, 0).includes(" 0 0 "));
    for (const glyph of ["sun", "partly", "cloud", "rain", "snow"] as const) {
        assert.ok(weatherWash(glyph, false).length > 0);
        assert.ok(weatherWash(glyph, true).length > 0);
    }
});
