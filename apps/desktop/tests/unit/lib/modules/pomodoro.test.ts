import { test } from "node:test";
import assert from "node:assert/strict";
import { TRACK_X0, TRACK_X1 } from "../../../../src/lib/modules/clock.ts";
import {
    POMODORO_PRESETS,
    cadenceLabel,
    chainGeometry,
    completionEvent,
    cycleTotalMs,
    initialPomodoro,
    matchCadencePreset,
    parsePomodoro,
    pomodoroEndsAt,
    pomodoroLeft,
    pomodoroProgress,
    pomodoroStatus,
    reducePomodoro,
    sanitizeCadence,
} from "../../../../src/lib/modules/pomodoro.ts";
import { UNDO_MS } from "../../../../src/lib/modules/timer.ts";

test("cadence presets match cleanly and custom values clamp to safe bounds", () => {
    assert.equal(matchCadencePreset(POMODORO_PRESETS[0]), "classic");
    assert.equal(matchCadencePreset(POMODORO_PRESETS[1]), "deep");
    assert.equal(matchCadencePreset(POMODORO_PRESETS[2]), "ultradian");
    assert.equal(matchCadencePreset({ focusMin: 30, breakMin: 7, longMin: 20, rounds: 3 }), "custom");
    assert.equal(cadenceLabel(POMODORO_PRESETS[0]), "25 / 5");
    assert.equal(cycleTotalMs(POMODORO_PRESETS[0]), (4 * 25 + 3 * 5 + 15) * 60_000);

    assert.deepEqual(sanitizeCadence({ focusMin: 0, breakMin: 999, longMin: -5, rounds: 99 }), {
        focusMin: 1,
        breakMin: 60,
        longMin: 1,
        rounds: 8,
    });
});

test("focus completion auto-starts break; break completion rests in ready on the next round", () => {
    let s = initialPomodoro();
    s = reducePomodoro(s, { type: "start", now: 0 });
    assert.equal(pomodoroStatus(s, 0), "running");

    const focusDone = 25 * 60_000;
    assert.equal(pomodoroStatus(s, focusDone), "done");
    assert.deepEqual(completionEvent(s), {
        finished: "focus",
        next: "shortBreak",
        finishedRound: 1,
        rounds: 4,
        minutes: 25,
        nextMinutes: 5,
    });

    s = reducePomodoro(s, { type: "tick", now: focusDone });
    assert.equal(s.phase, "shortBreak");
    assert.equal(s.round, 1);
    assert.equal(pomodoroStatus(s, focusDone), "running");
    assert.equal(pomodoroLeft(s, focusDone), 5 * 60_000);

    const breakDone = focusDone + 5 * 60_000;
    s = reducePomodoro(s, { type: "tick", now: breakDone });
    assert.equal(s.phase, "focus");
    assert.equal(s.round, 2);
    assert.equal(pomodoroStatus(s, breakDone), "ready");
});

test("final focus round transitions into longBreak and then resets to round 1 ready", () => {
    let s = { ...initialPomodoro(), round: 4 };
    s = reducePomodoro(s, { type: "start", now: 1_000 });
    const focusDone = 1_000 + 25 * 60_000;
    s = reducePomodoro(s, { type: "tick", now: focusDone });
    assert.equal(s.phase, "longBreak");
    assert.equal(s.round, 4);
    assert.equal(pomodoroStatus(s, focusDone), "running");
    assert.equal(pomodoroLeft(s, focusDone), 15 * 60_000);

    const longDone = focusDone + 15 * 60_000;
    s = reducePomodoro(s, { type: "tick", now: longDone });
    assert.equal(s.phase, "focus");
    assert.equal(s.round, 1);
    assert.equal(pomodoroStatus(s, longDone), "ready");
});

test("skip advances cleanly, pause/resume preserve remaining time, and reset is undoable for 5 s", () => {
    let s = reducePomodoro(initialPomodoro(), { type: "start", now: 1000 });
    s = reducePomodoro(s, { type: "pause", now: 61_000 });
    assert.equal(pomodoroLeft(s, 90_000), 24 * 60_000);

    s = reducePomodoro(s, { type: "resume", now: 90_000 });
    s = reducePomodoro(s, { type: "skip", now: 95_000 });
    assert.equal(s.phase, "shortBreak");
    assert.equal(pomodoroStatus(s, 95_000), "running");

    s = reducePomodoro(s, { type: "reset", now: 100_000 });
    assert.equal(s.phase, "focus");
    assert.equal(s.round, 1);
    assert.equal(pomodoroStatus(s, 100_000), "ready");
    assert.ok(s.undo);

    const restored = reducePomodoro(s, { type: "undo", now: 100_000 + UNDO_MS - 1 });
    assert.equal(restored.phase, "shortBreak");
    assert.equal(pomodoroStatus(restored, 100_000 + UNDO_MS - 1), "running");

    const expired = reducePomodoro(s, { type: "undo", now: 100_000 + UNDO_MS + 1 });
    assert.equal(expired.phase, "focus");
    assert.equal(pomodoroStatus(expired, 100_000 + UNDO_MS + 1), "ready");
});

test("parsePomodoro handles malformed storage and clamps out-of-range fields", () => {
    assert.deepEqual(parsePomodoro(null), initialPomodoro());
    assert.deepEqual(parsePomodoro("{bad"), initialPomodoro());
    const parsed = parsePomodoro(
        JSON.stringify({
            cadence: { focusMin: 50, breakMin: 10, longMin: 20, rounds: 2 },
            phase: "shortBreak",
            round: 5,
            pausedLeft: 999_999_999,
        }),
    );
    assert.equal(parsed.round, 2);
    assert.equal(parsed.pausedLeft, 10 * 60_000);
});

test("chainGeometry places all segments within track bounds and switches lantern tone on break", () => {
    const ready = chainGeometry(initialPomodoro(), 0);
    assert.equal(ready.segments.length, 8);
    assert.equal(ready.segments[0].state, "previewFirst");
    assert.equal(ready.lanternLunar, false);
    assert.equal(ready.lanternX, TRACK_X0);
    assert.deepEqual(
        ready.segments.map((seg) => seg.label),
        ["1", null, "2", null, "3", null, "4", "15 min"],
    );

    let s = { ...initialPomodoro(), round: 2 };
    s = reducePomodoro(s, { type: "start", now: 0 });
    const midFocus = chainGeometry(s, 10 * 60_000);
    assert.equal(midFocus.segments[0].state, "done");
    assert.equal(midFocus.segments[1].state, "done");
    assert.equal(midFocus.segments[2].state, "active");
    assert.equal(midFocus.lanternLunar, false);
    assert.ok(midFocus.lanternX > midFocus.segments[2].x0 && midFocus.lanternX < midFocus.segments[2].x1);
    for (const seg of midFocus.segments) {
        assert.ok(seg.x0 >= TRACK_X0 - 0.1 && seg.x1 <= TRACK_X1 + 0.5);
    }

    const onBreak = reducePomodoro(s, { type: "skip", now: 10 * 60_000 });
    const brkGeom = chainGeometry(onBreak, 12 * 60_000);
    assert.equal(brkGeom.lanternLunar, true);
    assert.equal(brkGeom.segments[3].state, "active");
});

test("pomodoroEndsAt, pomodoroProgress, and cadence action cover remaining branches", () => {
    const ready = initialPomodoro();
    assert.equal(pomodoroEndsAt(ready, 1000), 1000 + 25 * 60_000);
    assert.equal(pomodoroProgress(ready, 1000), 0);

    const running = reducePomodoro(ready, { type: "start", now: 1000 });
    assert.equal(pomodoroEndsAt(running, 2000), running.endsAt);
    assert.equal(pomodoroProgress(running, 1000 + 12.5 * 60_000), 0.5);

    const custom = reducePomodoro(running, {
        type: "cadence",
        cadence: { focusMin: 50, breakMin: 10, longMin: 30, rounds: 2 },
        now: 5000,
    });
    assert.equal(custom.cadence.focusMin, 50);
    assert.equal(custom.endsAt, undefined);

    // No-op pause/resume/reset/undo on ready state
    assert.equal(reducePomodoro(ready, { type: "pause", now: 1000 }).pausedLeft, undefined);
    assert.equal(reducePomodoro(ready, { type: "resume", now: 1000 }).endsAt, undefined);
    assert.equal(reducePomodoro(ready, { type: "reset", now: 1000 }).undo, undefined);
    assert.equal(reducePomodoro(ready, { type: "undo", now: 1000 }).undo, undefined);

    // Pause right at expiry delegates to tick
    const atEnd = reducePomodoro(running, { type: "pause", now: running.endsAt! });
    assert.equal(atEnd.phase, "shortBreak");
});

test("parsePomodoro handles null, bad JSON, invalid phase/round/pausedLeft, and valid paused state", () => {
    assert.equal(parsePomodoro(null).phase, "focus");
    assert.equal(parsePomodoro("{bad").phase, "focus");
    const fallback = parsePomodoro(
        JSON.stringify({ cadence: "bad", phase: "bogus", round: "x", endsAt: "no", pausedLeft: -1 }),
    );
    assert.equal(fallback.phase, "focus");
    assert.equal(fallback.round, 1);
    assert.equal(fallback.endsAt, undefined);
    assert.equal(fallback.pausedLeft, undefined);

    const paused = parsePomodoro(
        JSON.stringify({
            cadence: { focusMin: 20, breakMin: 5, longMin: 15, rounds: 3 },
            phase: "longBreak",
            round: 2,
            pausedLeft: 99_999_999,
        }),
    );
    assert.equal(paused.phase, "longBreak");
    assert.equal(paused.pausedLeft, 15 * 60_000);
});
