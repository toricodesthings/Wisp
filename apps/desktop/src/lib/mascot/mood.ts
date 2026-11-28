import type { Phase } from "../modules/weather.ts";
import type { EmotionName } from "./rig.ts";

export type MoodInput = {
    expressions: boolean;
    glance: boolean;
    night: boolean;
    idleS: number;
    sleepWhenIdle: boolean;
    timerRunning: boolean;
    stopwatchRunning: boolean;
    playing: boolean;
    loadingMs: number | null;
};

export type Reaction = { emotion: EmotionName; ms: number };

export type SkyHour = { night: boolean; sunrise: boolean; phase: Phase | null; code: number };

export function isNight(date: Date): boolean {
    const h = date.getHours();
    return h >= 23 || h < 6;
}

export function sleepAt(night: boolean, playing: boolean): { drowsy: number; asleep: number } {
    const k = playing ? 2 : 1;
    return night ? { drowsy: 60 * k, asleep: 300 * k } : { drowsy: 180 * k, asleep: 480 * k };
}

export function mood(input: MoodInput): EmotionName {
    if (!input.expressions) return "neutral";
    if (input.glance) return "happy";
    if (input.timerRunning) return "focused";
    if (input.sleepWhenIdle) {
        const at = sleepAt(input.night, input.playing);
        if (input.idleS >= at.asleep) return "asleep";
        if (input.idleS >= at.drowsy) return "drowsy";
    }
    if (input.loadingMs !== null && input.loadingMs >= 1000) return input.loadingMs > 8000 ? "thinking" : "confused";
    if (input.stopwatchRunning) return "focused";
    return "neutral";
}

// What the wisp feels about the hour under the scrub; null leaves the mood showing.
export function skyMood(h: SkyHour): EmotionName | null {
    if (h.night) return "drowsy";
    if (h.sunrise) return "waking";
    if (h.phase === "snow") return "happy";
    if (h.code === 66 || h.code === 67 || h.code >= 95) return "puzzled";
    if (h.code <= 2) return "content";
    return null;
}

// Each takes the gap since its last relevant event (null = never); repeats soften or vanish so they never feel canned.
export const REACTIONS = {
    open: (gapMs: number | null): Reaction | null =>
        gapMs === null || gapMs >= 120_000
            ? { emotion: "blush", ms: 2400 }
            : gapMs >= 20_000
              ? { emotion: "content", ms: 800 }
              : null,
    music: (gapMs: number | null): Reaction | null =>
        gapMs === null || gapMs >= 60_000 ? { emotion: "happy", ms: 1500 } : null,
    pick: (day: { code: number; phase: Phase | null }, gapMs: number | null, sameDay: boolean): Reaction | null => {
        if (gapMs !== null && (gapMs < 4000 || (sameDay && gapMs < 20_000))) return null;
        if (day.phase === "snow") return { emotion: "happy", ms: 1200 };
        return day.code <= 2 ? { emotion: "content", ms: 800 } : null;
    },
    weatherOpen: (phase: Phase | null, gapMs: number | null): Reaction | null =>
        phase === "snow" && (gapMs === null || gapMs >= 10 * 60_000) ? { emotion: "happy", ms: 1500 } : null,
    wake: (): Reaction => ({ emotion: "content", ms: 1700 }),
    relief: (): Reaction => ({ emotion: "content", ms: 600 }),
};
