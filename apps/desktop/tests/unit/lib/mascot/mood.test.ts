import { test } from "node:test";
import assert from "node:assert/strict";
import {
    accountMood,
    REACTIONS,
    financeMood,
    isNight,
    mood,
    sentimentMood,
    skyMood,
    sleepAt,
} from "../../../../src/lib/mascot/mood.ts";

const base = {
    expressions: true,
    glance: false,
    night: false,
    idleS: 0,
    sleepWhenIdle: true,
    timerRunning: false,
    stopwatchRunning: false,
    playing: false,
    loadingMs: null as number | null,
};

test("isNight covers 23:00 through 05:59", () => {
    assert.equal(isNight(new Date(2026, 10, 26, 22, 59)), false);
    assert.equal(isNight(new Date(2026, 10, 26, 23, 0)), true);
    assert.equal(isNight(new Date(2026, 10, 27, 5, 59)), true);
    assert.equal(isNight(new Date(2026, 10, 27, 6, 0)), false);
});

test("mood follows priority and expressions off overrides everything", () => {
    const all = { ...base, glance: true, idleS: 9999, timerRunning: true, stopwatchRunning: true, loadingMs: 3000 };
    assert.equal(mood({ ...all, expressions: false }), "neutral");
    assert.equal(mood(all), "happy");
    assert.equal(mood({ ...all, glance: false }), "focused");
    assert.equal(mood({ ...all, glance: false, timerRunning: false }), "asleep");
    assert.equal(mood({ ...all, glance: false, timerRunning: false, idleS: 0 }), "confused");
    assert.equal(mood({ ...all, glance: false, timerRunning: false, idleS: 0, desktopTyping: true }), "focused");
    assert.equal(mood({ ...all, glance: false, timerRunning: false, idleS: 0, loadingMs: null }), "focused");
    assert.equal(mood(base), "neutral");
});

test("idle dozes then sleeps, sooner at night, later with music, never when switched off", () => {
    assert.equal(mood({ ...base, idleS: 179 }), "neutral");
    assert.equal(mood({ ...base, idleS: 180 }), "drowsy");
    assert.equal(mood({ ...base, idleS: 480 }), "asleep");
    assert.equal(mood({ ...base, night: true, idleS: 60 }), "drowsy");
    assert.equal(mood({ ...base, night: true, idleS: 300 }), "asleep");
    assert.equal(mood({ ...base, playing: true, idleS: 480 }), "drowsy");
    assert.equal(mood({ ...base, sleepWhenIdle: false, idleS: 9999 }), "neutral");
    assert.deepEqual(sleepAt(false, true), { drowsy: 360, asleep: 960 });
});

test("a stopwatch can't hold off sleep, a timer can", () => {
    assert.equal(mood({ ...base, stopwatchRunning: true, idleS: 480 }), "asleep");
    assert.equal(mood({ ...base, timerRunning: true, idleS: 480 }), "focused");
    assert.equal(mood({ ...base, pomodoroPhase: "focus", idleS: 480 }), "focused");
    assert.equal(mood({ ...base, pomodoroPhase: "break", idleS: 480 }), "content");
});

test("loading shows nothing under a second, puzzles until 8 s, then thinks", () => {
    assert.equal(mood({ ...base, loadingMs: 999 }), "neutral");
    assert.equal(mood({ ...base, loadingMs: 1000 }), "confused");
    assert.equal(mood({ ...base, loadingMs: 8000 }), "confused");
    assert.equal(mood({ ...base, loadingMs: 8001 }), "thinking");
});

test("reactions habituate on repeats", () => {
    assert.deepEqual(REACTIONS.open(null), { emotion: "blush", ms: 2400 });
    assert.equal(REACTIONS.open(120_000)?.emotion, "blush");
    assert.equal(REACTIONS.open(119_999)?.emotion, "content");
    assert.equal(REACTIONS.open(20_000)?.emotion, "content");
    assert.equal(REACTIONS.open(19_999), null);
    assert.equal(REACTIONS.music(null)?.emotion, "happy");
    assert.equal(REACTIONS.music(60_000)?.emotion, "happy");
    assert.equal(REACTIONS.music(59_999), null);
    assert.equal(REACTIONS.wake().emotion, "content");
    assert.equal(REACTIONS.relief().emotion, "content");
});

const hour = { night: false, sunrise: false, phase: null, code: 3 } as const;

test("skyMood reads each hour, night first", () => {
    assert.equal(skyMood({ ...hour, night: true, code: 0 }), "drowsy");
    assert.equal(skyMood({ ...hour, night: true, phase: "snow", code: 73 }), "drowsy");
    assert.equal(skyMood({ ...hour, sunrise: true, code: 0 }), "waking");
    assert.equal(skyMood({ ...hour, phase: "snow", code: 71 }), "happy");
    assert.equal(skyMood({ ...hour, phase: "rain", code: 66 }), "puzzled");
    assert.equal(skyMood({ ...hour, phase: "rain", code: 95 }), "puzzled");
    assert.equal(skyMood({ ...hour, code: 0 }), "content");
    assert.equal(skyMood({ ...hour, code: 2 }), "content");
    assert.equal(skyMood({ ...hour, phase: "rain", code: 61 }), null);
    assert.equal(skyMood({ ...hour, code: 45 }), null);
});

test("picking days habituates, so clicking through the week stays quiet", () => {
    const snow = { code: 73, phase: "snow" } as const;
    const clear = { code: 0, phase: null } as const;
    assert.deepEqual(REACTIONS.pick(snow, null, false), { emotion: "happy", ms: 1200 });
    assert.deepEqual(REACTIONS.pick(clear, null, false), { emotion: "content", ms: 800 });
    assert.equal(REACTIONS.pick({ code: 3, phase: null }, null, false), null);
    assert.equal(REACTIONS.pick(snow, 3000, false), null);
    assert.equal(REACTIONS.pick(snow, 10_000, true), null);
    assert.ok(REACTIONS.pick(snow, 10_000, false));
    assert.ok(REACTIONS.pick(snow, 25_000, true));
});

test("opening the weather page only cheers for snow, once per 10 minutes", () => {
    assert.deepEqual(REACTIONS.weatherOpen("snow", null), { emotion: "happy", ms: 1500 });
    assert.equal(REACTIONS.weatherOpen("snow", 9 * 60_000), null);
    assert.ok(REACTIONS.weatherOpen("snow", 10 * 60_000));
    assert.equal(REACTIONS.weatherOpen("rain", null), null);
    assert.equal(REACTIONS.weatherOpen(null, null), null);
});

test("sentimentMood maps 0–100 sentiment across five expressive bands", () => {
    assert.equal(sentimentMood(0), "concerned");
    assert.equal(sentimentMood(24), "concerned");
    assert.equal(sentimentMood(25), "puzzled");
    assert.equal(sentimentMood(44), "puzzled");
    assert.equal(sentimentMood(45), "curious");
    assert.equal(sentimentMood(55), "curious");
    assert.equal(sentimentMood(56), "content");
    assert.equal(sentimentMood(74), "content");
    assert.equal(sentimentMood(75), "delighted");
    assert.equal(sentimentMood(100), "delighted");
});

const finBase = {
    error: null,
    stale: false,
    fetchedAt: 1000,
    slow: false,
    searching: false,
    view: "all" as const,
    sentimentScore: 68,
    sentimentReady: true,
};

test("financeMood prioritizes error and slow states over sentiment view", () => {
    assert.equal(financeMood({ ...finBase, view: "sentiment", error: "offline", stale: true }), "confused");
    assert.equal(financeMood({ ...finBase, view: "sentiment", error: "unavailable", stale: true }), "puzzled");
    assert.equal(financeMood({ ...finBase, searching: true }), "thinking");
    assert.equal(financeMood({ ...finBase, fetchedAt: null, stale: true }), "thinking");
    assert.equal(financeMood({ ...finBase, stale: true }), "drowsy");
    assert.equal(financeMood({ ...finBase, slow: true }), "thinking");
    assert.equal(financeMood({ ...finBase, view: "sentiment", sentimentReady: false }), "thinking");
    assert.equal(financeMood({ ...finBase, view: "sentiment", sentimentScore: 80 }), "delighted");
    assert.equal(financeMood({ ...finBase, view: "sentiment", sentimentScore: 20 }), "concerned");
    assert.equal(financeMood(finBase), null);
});

test("financePick reacts to ticker price moves and throttles only repeated clicks on the same ticker", () => {
    assert.equal(REACTIONS.financePick(null, null, false), null);
    assert.equal(REACTIONS.financePick(Number.NaN, null, false), null);
    assert.equal(REACTIONS.financePick(0.1, null, false), null);
    assert.equal(REACTIONS.financePick(-0.1, null, false), null);
    assert.equal(REACTIONS.financePick(0.5, null, false)?.emotion, "content");
    assert.equal(REACTIONS.financePick(2.2, null, false)?.emotion, "delighted");
    assert.equal(REACTIONS.financePick(6.0, null, false)?.emotion, "happy");
    assert.equal(REACTIONS.financePick(-1.8, null, false)?.emotion, "concerned");
    assert.equal(REACTIONS.financePick(-5.5, null, false)?.emotion, "surprised");
    assert.equal(REACTIONS.financePick(3.0, 5000, true), null);
    assert.ok(REACTIONS.financePick(3.0, 15_000, true));
    assert.ok(REACTIONS.financePick(-3.0, 500, false));
});

test("the Profile page feels each account state", () => {
    const out = { state: "out", busy: false, failed: false, ended: false, offline: false } as const;
    assert.equal(accountMood(out), "curious");
    assert.equal(accountMood({ ...out, busy: true, failed: true }), "thinking");
    assert.equal(accountMood({ ...out, failed: true, ended: true }), "concerned");
    assert.equal(accountMood({ ...out, ended: true }), "puzzled");
    assert.equal(accountMood({ ...out, state: "in" }), "content");
    assert.equal(accountMood({ ...out, state: "in", offline: true }), "drowsy");
    assert.equal(accountMood({ ...out, state: "unavailable" }), null);
});
