import type { FinanceError, FinanceView } from "../modules/finance.ts";
import type { Phase } from "../modules/weather.ts";
import type { EmotionName } from "./rig.ts";

export const TYPING_HOLD_MS = 1600;
export const DESKTOP_TYPING_HOLD_MS = 2500;

export type MoodInput = {
    expressions: boolean;
    glance: boolean;
    night: boolean;
    idleS: number;
    sleepWhenIdle: boolean;
    timerRunning: boolean;
    pomodoroPhase?: "focus" | "break" | null;
    stopwatchRunning: boolean;
    playing: boolean;
    loadingMs: number | null;
    desktopTyping?: boolean;
};

export type FinanceMoodInput = {
    error: FinanceError;
    stale: boolean;
    fetchedAt: number | null;
    slow: boolean;
    searching: boolean;
    view: FinanceView;
    sentimentScore: number;
    sentimentReady: boolean;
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
    if (input.timerRunning || input.pomodoroPhase === "focus") return "focused";
    if (input.pomodoroPhase === "break") return "content";
    if (input.sleepWhenIdle) {
        const at = sleepAt(input.night, input.playing);
        if (input.idleS >= at.asleep) return "asleep";
        if (input.idleS >= at.drowsy) return "drowsy";
    }
    if (input.desktopTyping) return "focused";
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

// Permanent held expression for the Finance sentiment view (0 = extreme fear, 100 = extreme greed).
export function sentimentMood(score: number): EmotionName {
    if (score < 25) return "concerned";
    if (score < 45) return "puzzled";
    if (score <= 55) return "curious";
    if (score < 75) return "content";
    return "delighted";
}

// Held expression on the Finance page: connection/load states first, then permanent sentiment on that view.
export function financeMood(input: FinanceMoodInput): EmotionName | null {
    if (input.error === "offline") return "confused";
    if (input.error === "unavailable") return "puzzled";
    if (input.searching || input.fetchedAt === null) return "thinking";
    if (input.stale) return "drowsy";
    if (input.slow) return "thinking";
    if (input.view === "sentiment") {
        return input.sentimentReady ? sentimentMood(input.sentimentScore) : "thinking";
    }
    return null;
}

// Held expression on the System page: focused while anything runs hot or a speed test runs.
const SHEET_MOOD = { ask: "curious", waiting: "thinking", declined: "content", error: "content" } as const;

/** The consent sheet is something the person is doing right now, so it outranks heat and the speed test. */
export function systemMood(input: {
    hot: boolean;
    testing: boolean;
    sheet?: keyof typeof SHEET_MOOD | null;
}): EmotionName | null {
    if (input.sheet) return SHEET_MOOD[input.sheet];
    return input.hot || input.testing ? "focused" : null;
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
    financePick: (pctChange: number | null, gapMs: number | null, sameSymbol: boolean): Reaction | null => {
        if (pctChange === null || !Number.isFinite(pctChange)) return null;
        if (sameSymbol && gapMs !== null && gapMs < 15_000) return null;
        if (pctChange >= 5) return { emotion: "happy", ms: 1500 };
        if (pctChange >= 1.5) return { emotion: "delighted", ms: 1400 };
        if (pctChange >= 0.15) return { emotion: "content", ms: 1100 };
        if (pctChange <= -5) return { emotion: "surprised", ms: 1400 };
        if (pctChange <= -0.15) return { emotion: "concerned", ms: 1300 };
        return null;
    },
    wake: (): Reaction => ({ emotion: "content", ms: 1700 }),
    relief: (): Reaction => ({ emotion: "content", ms: 600 }),
};
