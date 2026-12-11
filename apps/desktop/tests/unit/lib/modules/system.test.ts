import { test } from "node:test";
import assert from "node:assert/strict";
import {
    agoLabel,
    agoText,
    band,
    driveState,
    formatSize,
    heatColor,
    heatWord,
    mbps,
    memorySplit,
    minute,
    peak,
    pushSample,
    rate,
    ratedMax,
    reachState,
    ring,
    scrubAt,
    smooth,
    speedResult,
    sweep,
} from "../../../../src/lib/modules/system.ts";
import { SCENES } from "../../../../src/lib/modules/systemFixtures.ts";
import { systemMood } from "../../../../src/lib/mascot/mood.ts";

test("heat bands follow the maker's rated max", () => {
    assert.equal(band(83, 89), 2);
    assert.equal(band(84, 89), 3);
    assert.equal(band(68, 89), 1);
    assert.equal(band(69, 89), 2);
    assert.equal(band(49, 89), 0);
    assert.equal(band(null, 89), null);
    assert.equal(heatWord(null, 89), "No reading");
});

test("heat bands without a rated max fall back to 70 / 85", () => {
    assert.equal(band(69, null), 1);
    assert.equal(band(70, null), 2);
    assert.equal(band(84, null), 2);
    assert.equal(band(85, null), 3);
});

test("formatSize switches to TB at 1000 GB", () => {
    assert.equal(formatSize(931), "931 GB");
    assert.equal(formatSize(1863), "1.9 TB");
});

test("a drive is almost full from 90 %", () => {
    const d = { letter: "C", name: "", kind: null, totalGb: 1000 };
    assert.equal(driveState({ ...d, usedGb: 899 }).almostFull, false);
    assert.equal(driveState({ ...d, usedGb: 900 }).almostFull, true);
});

test("memory split never goes negative", () => {
    assert.equal(memorySplit({ ...SCENES.calm.mem, usedGb: 30, cachedGb: 9 }).free, 0);
});

test("pushSample caps the series and peak reads it", () => {
    const s = Array.from({ length: 70 }, (_, i) => pushSample([], i)).reduce(
        (a, b) => pushSample(a, b[0]),
        [] as number[],
    );
    assert.equal(s.length, 60);
    assert.equal(peak([3, 71.4, 20]), 71);
});

test("network figures and dial scale", () => {
    assert.deepEqual([0, 3.24, 412, 1201].map(mbps), ["0", "3.2", "412", "1.2"]);
    assert.deepEqual(
        [1, 10, 1000].map((v) => Math.round(sweep(v))),
        [0, 33, 100],
    );
    assert.equal(reachState(SCENES.nointernet.net), "offline");
    assert.equal(reachState({ ...SCENES.calm.net, internet: "reachable" }), "reachable");
});

test("ring knob sits at the start and end of the 270° sweep", () => {
    const [x0, y0] = ring(0, 100, 10).knob;
    const [x1, y1] = ring(100, 100, 10).knob;
    assert.ok(x0 < 50 && y0 > 50 && x1 > 50 && y1 > 50);
});

test("system mood is focused while hot or testing", () => {
    assert.equal(systemMood({ hot: true, testing: false }), "focused");
    assert.equal(systemMood({ hot: false, testing: true }), "focused");
    assert.equal(systemMood({ hot: false, testing: false }), null);
    assert.equal(systemMood({ hot: true, testing: false, sheet: "ask" }), "curious");
    assert.equal(systemMood({ hot: false, testing: false, sheet: "waiting" }), "thinking");
    assert.equal(systemMood({ hot: false, testing: false, sheet: "declined" }), "content");
});

test("ago labels count back from now across a minute of samples", () => {
    assert.equal(agoLabel(39, 40), "now");
    assert.equal(agoLabel(0, 40), "60 s ago");
    assert.equal(agoLabel(20, 40), "29 s ago");
});

test("last speed test ages in plain words", () => {
    assert.equal(agoText(20_000), "just now");
    assert.equal(agoText(5 * 60_000), "5 min ago");
    assert.equal(agoText(2 * 3_600_000), "2 h ago");
    assert.equal(agoText(3 * 86_400_000), "3 d ago");
});

test("ratedMax prefers the chip's own figure, then AMD's table", () => {
    assert.equal(ratedMax("AMD Ryzen 7 7800X3D 8-Core Processor", null), 89);
    assert.equal(ratedMax("AMD Ryzen 9 7950X 16-Core Processor", null), 95);
    assert.equal(ratedMax("AMD Ryzen 5 5600X 6-Core Processor", null), 90);
    assert.equal(ratedMax("Intel(R) Core(TM) i7-14700K", 100), 100);
    assert.equal(ratedMax("AMD Ryzen 7 2700X", null), null);
});

test("heatColor, heatWord, speedResult, rate, minute, smooth, and scrubAt cover remaining helpers", () => {
    assert.equal(heatColor(null, null), "var(--ink-muted)");
    assert.equal(heatColor(40, 90), "var(--sys-cool)");
    assert.equal(heatWord(null, null), "No reading");

    const sr = speedResult({ down: 400, up: 120, ping: 12, jitter: 2, at: 1000, where: "YYZ" }, 1000 + 120_000);
    assert.equal(sr.ago, "2 min ago");
    assert.equal(rate(0), "0 Mb/s");
    assert.equal(rate(1500), "1.5 Gb/s");

    const series = minute(1, 55, 10, 10);
    assert.equal(series.length, 10);
    assert.equal(series.at(-1), 55);

    assert.equal(smooth([]), "");
    const path = smooth([
        [0, 10],
        [10, 20],
        [20, 15],
    ]);
    assert.ok(path.startsWith("M0.0 10.0 Q") && path.endsWith("L20.0 15.0"));

    const svg = {
        getBoundingClientRect: () => ({ left: 10, width: 200 }),
        viewBox: { baseVal: { width: 100 } },
    } as unknown as SVGSVGElement;
    assert.equal(scrubAt({ clientX: 110 } as PointerEvent, svg, 0, 100, 11), 5);
});
