import type { FinanceError, FinanceView } from "../modules/finance.ts";
import type { Phase } from "../modules/weather.ts";
import type { EmotionName } from "./rig.ts";

export const TYPING_HOLD_MS = 1600;
export const DESKTOP_TYPING_HOLD_MS = 2500;

export type MoodInput = {
    expressions: boolean;
    glance: boolean;
    /** A notification in the Glance; `held` ones wait for an answer. */
    notice?: "new" | "held" | null;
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

function dozing(input: MoodInput): EmotionName | null {
    if (!input.sleepWhenIdle) return null;
    const at = sleepAt(input.night, input.playing);
    if (input.idleS >= at.asleep) return "asleep";
    return input.idleS >= at.drowsy ? "drowsy" : null;
}

function busy(input: MoodInput): EmotionName {
    if (input.desktopTyping) return "focused";
    if (input.loadingMs !== null && input.loadingMs >= 1000) return input.loadingMs > 8000 ? "thinking" : "confused";
    return input.stopwatchRunning ? "focused" : "neutral";
}

export function mood(input: MoodInput): EmotionName {
    if (!input.expressions) return "neutral";
    if (input.notice) return input.notice === "held" ? "surprised" : "curious";
    if (input.glance) return "happy";
    if (input.timerRunning || input.pomodoroPhase === "focus") return "focused";
    if (input.pomodoroPhase === "break") return "content";
    return dozing(input) ?? busy(input);
}

export function skyMood(h: SkyHour): EmotionName | null {
    if (h.night) return "drowsy";
    if (h.sunrise) return "waking";
    if (h.phase === "snow") return "happy";
    if (h.code === 66 || h.code === 67 || h.code >= 95) return "puzzled";
    if (h.code <= 2) return "content";
    return null;
}

export function sentimentMood(score: number): EmotionName {
    if (score < 25) return "concerned";
    if (score < 45) return "puzzled";
    if (score <= 55) return "curious";
    if (score < 75) return "content";
    return "delighted";
}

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

const SHEET_MOOD = { ask: "curious", waiting: "thinking", declined: "content", error: "content" } as const;

export function systemMood(input: {
    hot: boolean;
    testing: boolean;
    sheet?: keyof typeof SHEET_MOOD | null;
}): EmotionName | null {
    if (input.sheet) return SHEET_MOOD[input.sheet];
    return input.hot || input.testing ? "focused" : null;
}

/** The Profile page's held expression. A sign-in that failed gets soft worry, never judgement. */
export function accountMood(input: {
    state: "in" | "out" | "unavailable";
    busy: boolean;
    failed: boolean;
    ended: boolean;
    offline: boolean;
}): EmotionName | null {
    if (input.state === "unavailable") return null;
    if (input.state === "in") return input.offline ? "drowsy" : "content";
    if (input.busy) return "thinking";
    if (input.failed) return "concerned";
    return input.ended ? "puzzled" : "curious";
}

const MOVE_REACTIONS: [(pct: number) => boolean, Reaction][] = [
    [(pct) => pct >= 5, { emotion: "happy", ms: 1500 }],
    [(pct) => pct >= 1.5, { emotion: "delighted", ms: 1400 }],
    [(pct) => pct >= 0.15, { emotion: "content", ms: 1100 }],
    [(pct) => pct <= -5, { emotion: "surprised", ms: 1400 }],
    [(pct) => pct <= -0.15, { emotion: "concerned", ms: 1300 }],
];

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
        const move = MOVE_REACTIONS.find(([moved]) => moved(pctChange));
        return move ? { ...move[1] } : null;
    },
    signedIn: (): Reaction => ({ emotion: "delighted", ms: 1600 }),
    wake: (): Reaction => ({ emotion: "content", ms: 1700 }),
    relief: (): Reaction => ({ emotion: "content", ms: 600 }),
};
