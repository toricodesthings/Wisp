import { test } from "node:test";
import assert from "node:assert/strict";
import {
    classifyHeadlineMood,
    combineSentiment,
    computeEquitiesSentiment,
    vixRegime,
} from "../../../../src/lib/modules/financeSentiment.ts";

test("vixRegime hits piecewise breakpoints 12/20/35 and clamps outside", () => {
    assert.equal(vixRegime(8), 90);
    assert.equal(vixRegime(12), 90);
    assert.equal(vixRegime(16), 70);
    assert.equal(vixRegime(20), 50);
    assert.equal(vixRegime(35), 10);
    assert.equal(vixRegime(50), 10);
});

test("computeEquitiesSentiment returns null below 130 SPY or 55 VIX closes", () => {
    assert.equal(computeEquitiesSentiment(Array(129).fill(500), Array(60).fill(15)), null);
    assert.equal(computeEquitiesSentiment(Array(130).fill(500), Array(54).fill(15)), null);
});

test("computeEquitiesSentiment computes neutral baseline, clamps extremes, and offsets t-1 / t-5", () => {
    const flatSpy = Array(140).fill(500);
    const flatVix = Array(60).fill(20);
    const neutral = computeEquitiesSentiment(flatSpy, flatVix);
    assert.deepEqual(neutral, { score: 50, yesterday: 50, lastWeek: 50, vix: 20 });

    const bullSpy = [...Array(134).fill(400), 500, 510, 520, 530, 540, 600];
    const calmVix = [...Array(54).fill(25), 12, 11, 11, 10, 10, 9];
    const bull = computeEquitiesSentiment(bullSpy, calmVix);
    assert.ok(bull);
    assert.ok(bull.score <= 100 && bull.score >= 85);
    assert.ok(bull.score >= bull.lastWeek);

    const bearSpy = [...Array(134).fill(600), 500, 480, 460, 440, 420, 350];
    const panicVix = [...Array(54).fill(14), 28, 30, 32, 35, 38, 45];
    const bear = computeEquitiesSentiment(bearSpy, panicVix);
    assert.ok(bear);
    assert.ok(bear.score >= 0 && bear.score <= 15);
});

test("combineSentiment handles both sides, partial side, and both null", () => {
    assert.deepEqual(combineSentiment(64, 74), { score: 69, partial: false });
    assert.deepEqual(combineSentiment(64, null), { score: 64, partial: true });
    assert.deepEqual(combineSentiment(null, 74), { score: 74, partial: true });
    assert.equal(combineSentiment(null, null), null);
});

test("classifyHeadlineMood distinguishes bullish, bearish, negated, and neutral titles", () => {
    assert.equal(classifyHeadlineMood("AI data-center demand lifts NVIDIA outlook ahead of next quarter"), "up");
    assert.equal(classifyHeadlineMood("Tech stocks plunge 4% after guidance warning"), "down");
    assert.equal(classifyHeadlineMood("Chipmaker fails to rally despite earnings release"), "down");
    assert.equal(classifyHeadlineMood("Apple supply chain holds steady ahead of spring hardware refresh"), "flat");
    assert.equal(classifyHeadlineMood("Top 5 stocks to watch this week"), "flat");
    assert.equal(classifyHeadlineMood("Fed signals more rate cuts in 2027"), "flat");
    assert.equal(classifyHeadlineMood("Nvidia shares surge, no end in sight"), "up");
});

test("classifyHeadlineMood weighs explicit percentage moves and eases-fears negation", () => {
    assert.equal(classifyHeadlineMood("Shares move +8% after update"), "up");
    assert.equal(classifyHeadlineMood("Index slips -8% on open"), "down");
    assert.equal(classifyHeadlineMood("Recession and downgrade fears ease after steady jobs report"), "up");
});
