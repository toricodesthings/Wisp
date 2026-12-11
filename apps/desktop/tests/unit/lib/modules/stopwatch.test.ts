import { test } from "node:test";
import assert from "node:assert/strict";
import {
    best,
    currentLap,
    elapsed,
    initialStopwatch,
    parseStopwatch,
    reduceStopwatch,
} from "../../../../src/lib/modules/stopwatch.ts";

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

test("parseStopwatch restores valid state and falls back on malformed JSON", () => {
    assert.deepEqual(parseStopwatch(null), initialStopwatch());
    assert.deepEqual(parseStopwatch("{"), initialStopwatch());
    assert.deepEqual(parseStopwatch(JSON.stringify({ accumulated: -1, startedAt: "no", laps: "bad" })), {
        accumulated: 0,
        startedAt: undefined,
        laps: [],
    });
    assert.deepEqual(
        parseStopwatch(JSON.stringify({ accumulated: 1200, startedAt: 5000, laps: [100, -5, "x", 250] })),
        {
            accumulated: 1200,
            startedAt: 5000,
            laps: [100, 250],
        },
    );
});

test("stopwatch reducer handles no-op start/pause/reset, empty best, and undo expiry", () => {
    const empty = initialStopwatch();
    assert.equal(best(empty), null);
    assert.deepEqual(reduceStopwatch(empty, { type: "pause", now: 100 }), { ...empty, undo: undefined });
    assert.deepEqual(reduceStopwatch(empty, { type: "reset", now: 100 }), { ...empty, undo: undefined });
    assert.deepEqual(reduceStopwatch(empty, { type: "undo", now: 100 }), { ...empty, undo: undefined });

    const running = reduceStopwatch(empty, { type: "start", now: 1000 });
    assert.equal(reduceStopwatch(running, { type: "start", now: 2000 }).startedAt, 1000);

    const reset = reduceStopwatch(running, { type: "reset", now: 3000 });
    assert.ok(reduceStopwatch(reset, { type: "expireUndo", now: 4000 }).undo);
    assert.equal(reduceStopwatch(reset, { type: "expireUndo", now: 9000 }).undo, undefined);
});
