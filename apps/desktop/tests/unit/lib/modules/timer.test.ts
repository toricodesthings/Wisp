import { test } from "node:test";
import assert from "node:assert/strict";
import {
    DONE_FRESH_MS,
    MAX_DURATION_MS,
    MIN_DURATION_MS,
    UNDO_MS,
    doneIsFresh,
    endsAt,
    initialTimer,
    isPreset,
    left,
    parseTimer,
    progress,
    reduceTimer,
    status,
} from "../../../../src/lib/modules/timer.ts";

test("start, pause and resume keep the remaining time exact", () => {
    let s = initialTimer(25);
    s = reduceTimer(s, { type: "start", now: 1000 });
    assert.equal(status(s, 1000), "running");
    assert.equal(left(s, 61_000), 24 * 60_000);

    s = reduceTimer(s, { type: "pause", now: 61_000 });
    assert.equal(status(s, 120_000), "paused");
    assert.equal(left(s, 120_000), 24 * 60_000);

    s = reduceTimer(s, { type: "resume", now: 200_000 });
    assert.equal(status(s, 200_000), "running");
    assert.equal(left(s, 200_000), 24 * 60_000);
});

test("add5 works while ready and while running", () => {
    let s = initialTimer(15);
    s = reduceTimer(s, { type: "add5", now: 0 });
    assert.equal(s.preset, 20);
    s = reduceTimer(s, { type: "start", now: 1000 });
    s = reduceTimer(s, { type: "add5", now: 2000 });
    assert.equal(left(s, 2000), 25 * 60_000 - 1000);
});

test("reset can be undone within 5 s and expires afterwards", () => {
    let s = reduceTimer(initialTimer(10), { type: "start", now: 1000 });
    s = reduceTimer(s, { type: "reset", now: 5000 });
    assert.equal(status(s, 5000), "ready");
    assert.ok(s.undo);

    const restored = reduceTimer(s, { type: "undo", now: 5000 + UNDO_MS - 1 });
    assert.equal(status(restored, 5000 + UNDO_MS - 1), "running");

    const expired = reduceTimer(s, { type: "undo", now: 5000 + UNDO_MS + 1 });
    assert.equal(status(expired, 5000 + UNDO_MS + 1), "ready");
});

test("done at endsAt and preset restarts a running timer", () => {
    let s = reduceTimer(initialTimer(5), { type: "start", now: 0 });
    assert.equal(status(s, 5 * 60_000), "done");
    const afterTick = reduceTimer(s, { type: "tick", now: 5 * 60_000 });
    assert.equal(status(afterTick, 5 * 60_000), "ready");

    s = reduceTimer(s, { type: "preset", minutes: 15, now: 10_000 });
    assert.equal(status(s, 10_000), "running");
    assert.equal(left(s, 10_000), 15 * 60_000);
});

test("setDuration clamps to 1 s .. 3 h and start/reset preserve custom duration", () => {
    let s = reduceTimer(initialTimer(25), { type: "setDuration", ms: 200, now: 0 });
    assert.equal(s.durationMs, MIN_DURATION_MS);

    s = reduceTimer(s, { type: "setDuration", ms: 99_000_000, now: 0 });
    assert.equal(s.durationMs, MAX_DURATION_MS);

    s = reduceTimer(s, { type: "setDuration", ms: 750_000, now: 0 });
    assert.equal(s.durationMs, 750_000);
    assert.equal(isPreset(25 * 60_000), 25);
    assert.equal(isPreset(750_000), null);

    s = reduceTimer(s, { type: "start", now: 1_000 });
    assert.equal(status(s, 1_000), "running");
    assert.equal(left(s, 1_000), 750_000);

    s = reduceTimer(s, { type: "reset", now: 11_000 });
    assert.equal(status(s, 11_000), "ready");
    assert.equal(left(s, 11_000), 750_000);

    const undone = reduceTimer(s, { type: "undo", now: 12_000 });
    assert.equal(status(undone, 12_000), "running");
    assert.equal(left(undone, 12_000), 739_000);
});

test("a finished timer only glances while it is fresh", () => {
    assert.equal(doneIsFresh(0, DONE_FRESH_MS), true);
    assert.equal(doneIsFresh(0, DONE_FRESH_MS + 1), false);
});

test("parseTimer restores valid fields and falls back on bad or missing JSON", () => {
    assert.deepEqual(parseTimer(null, 15), initialTimer(15));
    assert.deepEqual(parseTimer("{bad", 15), initialTimer(15));
    assert.deepEqual(parseTimer(JSON.stringify({ preset: -1, durationMs: 0, endsAt: "x", pausedLeft: -5 }), 10), {
        preset: 10,
        durationMs: 600_000,
        endsAt: undefined,
        pausedLeft: undefined,
    });
    assert.deepEqual(parseTimer(JSON.stringify({ preset: 5, durationMs: 300_000, endsAt: 9000, pausedLeft: 12_000 })), {
        preset: 5,
        durationMs: 300_000,
        endsAt: 9000,
        pausedLeft: 12_000,
    });
});

test("endsAt, progress, and reducer edge cases cover paused, ready, and expired states", () => {
    const ready = initialTimer(15);
    assert.equal(endsAt(ready, 1000), 1000 + 15 * 60_000);
    assert.equal(progress(ready, 1000), 0);
    assert.equal(progress({ preset: 15, durationMs: 0, endsAt: 2000 }, 1000), 0);

    // Start with zero duration falls back to preset
    const started = reduceTimer({ preset: 5, durationMs: 0 }, { type: "start", now: 1000 });
    assert.equal(started.durationMs, 5 * 60_000);
    assert.equal(endsAt(started, 1000), 1000 + 5 * 60_000);
    assert.equal(progress(started, 1000 + 150_000), 0.5);

    // Pause when ready or already finished
    assert.deepEqual(reduceTimer(ready, { type: "pause", now: 1000 }), { ...ready, undo: undefined });
    assert.equal(reduceTimer(started, { type: "pause", now: started.endsAt! + 1 }).pausedLeft, undefined);

    // Resume when ready is a no-op
    assert.equal(reduceTimer(ready, { type: "resume", now: 1000 }).endsAt, undefined);

    // add5 while paused extends both durationMs and pausedLeft
    const paused = reduceTimer(started, { type: "pause", now: 61_000 });
    const extended = reduceTimer(paused, { type: "add5", now: 62_000 });
    assert.equal(extended.pausedLeft, paused.pausedLeft! + 5 * 60_000);
    assert.equal(extended.durationMs, paused.durationMs + 5 * 60_000);

    // Reset when ready, preset when ready, tick expiring undo
    assert.equal(reduceTimer(ready, { type: "reset", now: 1000 }).undo, undefined);
    const p5 = reduceTimer(ready, { type: "preset", minutes: 5, now: 1000 });
    assert.equal(p5.endsAt, undefined);
    assert.equal(p5.durationMs, 300_000);

    const withUndo = reduceTimer(started, { type: "reset", now: 2000 });
    assert.ok(reduceTimer(withUndo, { type: "tick", now: 3000 }).undo);
    assert.equal(reduceTimer(withUndo, { type: "tick", now: 2000 + UNDO_MS + 1 }).undo, undefined);
});
