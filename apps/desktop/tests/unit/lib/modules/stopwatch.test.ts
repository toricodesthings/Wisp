import { test } from "node:test";
import assert from "node:assert/strict";
import { best, currentLap, elapsed, initialStopwatch, reduceStopwatch } from "../../../../src/lib/modules/stopwatch.ts";

test("elapsed tracks across pause and resume", () => {
    let s = initialStopwatch();
    s = reduceStopwatch(s, { type: "start", now: 1000 });
    assert.equal(elapsed(s, 3500), 2500);
    s = reduceStopwatch(s, { type: "pause", now: 3500 });
    assert.equal(elapsed(s, 9000), 2500);
    s = reduceStopwatch(s, { type: "start", now: 9000 });
    assert.equal(elapsed(s, 10_000), 3500);
});

test("laps are stored newest first and best picks the minimum", () => {
    let s = reduceStopwatch(initialStopwatch(), { type: "start", now: 0 });
    s = reduceStopwatch(s, { type: "lap", now: 5000 });
    s = reduceStopwatch(s, { type: "lap", now: 8000 });
    assert.deepEqual(s.laps, [3000, 5000]);
    assert.equal(best(s), 3000);
    assert.equal(currentLap(s, 9500), 1500);
});

test("reset and undo restore laps and elapsed", () => {
    let s = reduceStopwatch(initialStopwatch(), { type: "start", now: 0 });
    s = reduceStopwatch(s, { type: "lap", now: 4000 });
    s = reduceStopwatch(s, { type: "reset", now: 6000 });
    assert.equal(elapsed(s, 6000), 0);
    assert.deepEqual(s.laps, []);

    s = reduceStopwatch(s, { type: "undo", now: 8000 });
    assert.deepEqual(s.laps, [4000]);
    assert.equal(elapsed(s, 8000), 8000);
});
