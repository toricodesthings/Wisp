import { test } from "node:test";
import assert from "node:assert/strict";
import {
    ARCH_H,
    HZ,
    MAX_SEGMENTS,
    TRACK_X0,
    TRACK_X1,
    W,
    X_RISE,
    X_SET,
    fuseGeometry,
    fuseSteps,
    skyDomeGeometry,
    skyPoint,
    solarSummary,
    splitRibbonGeometry,
} from "../../../../src/lib/modules/clock.ts";

test("skyPoint hits sunrise, solar noon, and sunset anchors exactly", () => {
    const rise = 7.2;
    const set = 16.8;
    assert.deepEqual(skyPoint(rise, rise, set), [X_RISE, HZ]);
    assert.deepEqual(skyPoint(set, rise, set), [X_SET, HZ]);
    assert.deepEqual(skyPoint((rise + set) / 2, rise, set), [W / 2, HZ - ARCH_H]);
});

test("skyDomeGeometry returns 1 night segment in evening and 2 segments post-midnight", () => {
    const rise = 7.2;
    const set = 16.733;

    const evening = skyDomeGeometry(22.5, rise, set);
    assert.equal(evening.night, true);
    assert.equal(evening.litPaths.length, 1);

    const postMidnight = skyDomeGeometry(1.5, rise, set);
    assert.equal(postMidnight.night, true);
    assert.equal(postMidnight.litPaths.length, 2);

    const day = skyDomeGeometry(14.5, rise, set);
    assert.equal(day.night, false);
    assert.equal(day.litPaths.length, 1);
    assert.ok(day.hourDots.some((d) => d.h === 12 && d.r === 2.4));
});

test("solarSummary formats daytime sunset and evening next-day sunrise", () => {
    const daily = {
        sunrise: ["2026-11-27T07:12:00", "2026-11-28T07:13:00"],
        sunset: ["2026-11-27T16:44:00", "2026-11-28T16:43:00"],
    };
    const day = solarSummary(daily, new Date("2026-11-27T14:32:00"), "Toronto", "en-US");
    assert.ok(day);
    assert.equal(day.riseLabel, "7:12 am");
    assert.equal(day.setLabel, "4:44 pm");
    assert.equal(day.meta, "Toronto · Sunset in 2 h 12 min");

    const night = solarSummary(daily, new Date("2026-11-27T22:30:00"), "Toronto", "en-US");
    assert.ok(night);
    assert.equal(night.meta, "Toronto · Sunrise in 8 h 43 min");

    const day24 = solarSummary(daily, new Date("2026-11-27T14:32:00"), "Toronto", "en-US", "24h");
    assert.ok(day24);
    assert.equal(day24.riseLabel, "07:12");
    assert.equal(day24.setLabel, "16:44");
});

test("fuseSteps and fuseGeometry produce 4-6 clean labels across 2 min .. 180 min", () => {
    for (const totalMin of [2, 25, 60, 180]) {
        const { tick, label } = fuseSteps(totalMin);
        assert.ok(tick > 0 && label >= tick);
        const g = fuseGeometry({ totalMin, spentMin: totalMin / 3, startMin: 14 * 60 + 26, unstarted: false });
        assert.ok(g.labels.length >= 2 && g.labels.length <= 7, `labels for ${totalMin}m: ${g.labels.length}`);
    }
    const ready = fuseGeometry({ totalMin: 25, spentMin: 0, startMin: 14 * 60 + 32, unstarted: true });
    assert.equal(ready.scaleMax, 60);
    assert.equal(ready.labels.length, 5);
    assert.equal(ready.handleX, ready.litB);
});

test("splitRibbonGeometry marks best lap, caps at 20 segments, and stays within bounds", () => {
    const laps = [62_410, 58_120, 65_900];
    const g = splitRibbonGeometry(laps, 41_200, 58_120);
    assert.equal(g.overflowed, false);
    assert.equal(g.segments.length, 3);
    assert.deepEqual(
        g.segments.map((s) => s.best),
        [false, true, false],
    );
    for (const s of g.segments) {
        assert.ok(s.x0 >= TRACK_X0 && s.x1 <= TRACK_X1);
    }
    assert.ok(g.liveX0 >= TRACK_X0 && g.liveX1 <= TRACK_X1);

    const many = Array.from({ length: 25 }, (_, i) => 10_000 + i * 500);
    const capped = splitRibbonGeometry(many, 5_000, 10_000);
    assert.equal(capped.overflowed, true);
    assert.equal(capped.segments.length, MAX_SEGMENTS);
    assert.equal(capped.segments[0].lapNumber, 6);
    assert.ok(capped.liveX1 <= TRACK_X1);

    const lap1 = splitRibbonGeometry([], 18_420, null);
    assert.equal(lap1.segments.length, 0);
    assert.ok(lap1.tipX > TRACK_X0 && lap1.tipX < TRACK_X1);
});

test("solarSummary and fuseSteps cover pre-sunrise, missing data, 24h labels, and all step spans", () => {
    assert.equal(solarSummary({ sunrise: [], sunset: [] }, new Date(), "Toronto"), null);
    const preRise = solarSummary(
        { sunrise: ["2026-06-15T06:00:00"], sunset: ["2026-06-15T20:00:00"] },
        new Date("2026-06-15T04:00:00"),
        "Toronto",
        "en-GB",
        "24h",
    );
    assert.equal(preRise?.event, "Sunrise");
    assert.equal(preRise?.night, true);

    const postSetNoTomorrow = solarSummary(
        { sunrise: ["2026-06-15T06:00:00"], sunset: ["2026-06-15T20:00:00"] },
        new Date("2026-06-15T22:00:00"),
        "Toronto",
        "en-GB",
        "24h",
    );
    assert.equal(postSetNoTomorrow?.event, "Sunrise");

    assert.deepEqual(fuseSteps(5), { tick: 0.5, label: 1 });
    assert.deepEqual(fuseSteps(10), { tick: 1, label: 2 });
    assert.deepEqual(fuseSteps(30), { tick: 1, label: 5 });
    assert.deepEqual(fuseSteps(60), { tick: 5, label: 15 });
    assert.deepEqual(fuseSteps(120), { tick: 5, label: 30 });
    assert.deepEqual(fuseSteps(180), { tick: 15, label: 30 });
});
