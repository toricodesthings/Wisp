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
    wake: (): Reaction => ({ emotion: "content", ms: 1700 }),
    relief: (): Reaction => ({ emotion: "content", ms: 600 }),
};
