import { test } from "node:test";
import assert from "node:assert/strict";
import { isNight, mood } from "../src/lib/mascot/mood.ts";

const base = {
    expressions: true,
    glance: false,
    night: false,
    idleS: 0,
    sleepAtNight: true,
    timerRunning: false,
    playStartedAt: null as number | null,
    now: 10_000,
};

test("isNight covers 23:00 through 05:59", () => {
    assert.equal(isNight(new Date(2026, 10, 26, 22, 59)), false);
    assert.equal(isNight(new Date(2026, 10, 26, 23, 0)), true);
    assert.equal(isNight(new Date(2026, 10, 27, 5, 59)), true);
    assert.equal(isNight(new Date(2026, 10, 27, 6, 0)), false);
});

test("mood follows priority and expressions off overrides everything", () => {
    assert.equal(
        mood({ ...base, expressions: false, glance: true, night: true, idleS: 600, timerRunning: true }),
        "neutral",
    );
    assert.equal(mood({ ...base, glance: true, night: true, idleS: 600, timerRunning: true }), "happy");
    assert.equal(mood({ ...base, night: true, idleS: 300, timerRunning: true }), "asleep");
    assert.equal(mood({ ...base, night: true, idleS: 300, sleepAtNight: false, timerRunning: true }), "focused");
    assert.equal(mood({ ...base, timerRunning: true, playStartedAt: 9500 }), "focused");
    assert.equal(mood({ ...base, playStartedAt: 9000, now: 10_000 }), "happy");
    assert.equal(mood({ ...base, playStartedAt: 8000, now: 10_000 }), "neutral");
    assert.equal(mood(base), "neutral");
});
