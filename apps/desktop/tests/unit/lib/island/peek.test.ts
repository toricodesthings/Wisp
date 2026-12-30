import { test } from "node:test";
import assert from "node:assert/strict";
import { live, peekRight } from "../../../../src/lib/island/peek.ts";

const now = new Date(2026, 10, 26, 14, 32);

test("peekRight obeys priority: timer > stopwatch > playing track > weather > short date", () => {
    assert.deepEqual(
        peekRight({
            timer: { active: true, leftMs: (18 * 60 + 42) * 1000 },
            stopwatch: { running: true, elapsedMs: 65_000 },
            media: { playing: true, title: "Holocene" },
            weather: { temp: 8, glyph: "sun" },
            now,
            locale: "en-US",
        }),
        { text: "18:42", tone: "accent" },
    );

    assert.deepEqual(
        peekRight({
            stopwatch: { running: true, elapsedMs: 65_000 },
            media: { playing: true, title: "Holocene" },
            weather: { temp: 8, glyph: "sun" },
            now,
            locale: "en-US",
        }),
        { text: "1:05", tone: "ink" },
    );

    assert.deepEqual(
        peekRight({
            media: { playing: true, title: "Holocene" },
            weather: { temp: 8, glyph: "sun" },
            now,
            locale: "en-US",
        }),
        { text: "Holocene", tone: "soft", truncate: true },
    );

    assert.deepEqual(
        peekRight({
            media: { playing: false, title: "Holocene" },
            weather: { temp: 8.4, glyph: "rain" },
            now,
            locale: "en-US",
        }),
        { text: "8°", tone: "ink", glyph: "rain" },
    );

    assert.deepEqual(peekRight({ now, locale: "en-US" }), { text: "Thu 26", tone: "soft" });
});

test("live shows timer, then stopwatch, then playing music, and nothing when idle", () => {
    const all = {
        timer: { active: true, leftMs: 90_000 },
        stopwatch: { running: true, elapsedMs: 65_000 },
        media: { playing: true, title: "Holocene" },
        now,
    };
    assert.deepEqual(live(all), { icon: "timer", text: "1:30", tone: "accent" });
    assert.deepEqual(live({ ...all, timer: null }), { icon: "stopwatch", text: "1:05", tone: "ink" });
    assert.deepEqual(live({ ...all, timer: null, stopwatch: null }), { icon: "music", text: null, tone: "ink" });
    assert.deepEqual(
        live({
            media: { playing: true, title: "Holocene", coverUrl: "blob:cover-1" },
            now,
        }),
        { icon: "music", art: "blob:cover-1", text: null, tone: "ink" },
    );
    assert.equal(live({ media: { playing: false, title: "Holocene" }, weather: { temp: 8, glyph: "sun" }, now }), null);
});

test("pomodoro sits between timer and stopwatch, using accent for focus and lunar for breaks", () => {
    assert.deepEqual(
        live({
            pomodoro: { active: true, leftMs: 12 * 60_000, phase: "focus" },
            stopwatch: { running: true, elapsedMs: 5000 },
            now,
        }),
        { icon: "pomodoro", text: "12:00", tone: "accent" },
    );
    assert.deepEqual(live({ pomodoro: { active: true, leftMs: 180_000, phase: "shortBreak" }, now }), {
        icon: "pomodoro",
        text: "3:00",
        tone: "lunar",
    });
    assert.deepEqual(peekRight({ pomodoro: { active: true, leftMs: 900_000, phase: "longBreak" }, now }), {
        text: "15:00",
        tone: "lunar",
    });
});

test("pomodoro sits between timer and stopwatch, using accent for focus and lunar for breaks", () => {
    assert.deepEqual(
        live({
            pomodoro: { active: true, leftMs: 12 * 60_000, phase: "focus" },
            stopwatch: { running: true, elapsedMs: 5000 },
            now,
        }),
        { icon: "pomodoro", text: "12:00", tone: "accent" },
    );
    assert.deepEqual(live({ pomodoro: { active: true, leftMs: 180_000, phase: "shortBreak" }, now }), {
        icon: "pomodoro",
        text: "3:00",
        tone: "lunar",
    });
    assert.deepEqual(peekRight({ pomodoro: { active: true, leftMs: 900_000, phase: "longBreak" }, now }), {
        text: "15:00",
        tone: "lunar",
    });
});
