import { finite, freshUndo } from "./parse.ts";

export const STOPWATCH_KEY = "wisp.stopwatch";
const UNDO_MS = 5000;

export type StopwatchUndo = {
    startedAt?: number;
    accumulated: number;
    laps: number[];
    expiresAt: number;
};

export type StopwatchState = {
    startedAt?: number;
    accumulated: number;
    laps: number[];
    undo?: StopwatchUndo;
};

export type StopwatchAction =
    | { type: "start"; now: number }
    | { type: "pause"; now: number }
    | { type: "lap"; now: number }
    | { type: "reset"; now: number }
    | { type: "undo"; now: number }
    | { type: "expireUndo"; now: number };

export function initialStopwatch(): StopwatchState {
    return { accumulated: 0, laps: [] };
}

export function parseStopwatch(raw: string | null): StopwatchState {
    if (!raw) return initialStopwatch();
    try {
        const d = JSON.parse(raw) as Record<string, unknown>;
        return {
            accumulated: Math.max(0, finite(d.accumulated) ?? 0),
            startedAt: finite(d.startedAt),
            laps: Array.isArray(d.laps) ? d.laps.filter(isLap) : [],
        };
    } catch {
        return initialStopwatch();
    }
}

const isLap = (value: unknown): value is number => (finite(value) ?? -1) >= 0;

export function elapsed(state: StopwatchState, now: number): number {
    return state.accumulated + (state.startedAt !== undefined ? Math.max(0, now - state.startedAt) : 0);
}

export function currentLap(state: StopwatchState, now: number): number {
    const previous = state.laps.reduce((sum, n) => sum + n, 0);
    return Math.max(0, elapsed(state, now) - previous);
}

export function best(state: StopwatchState): number | null {
    if (!state.laps.length) return null;
    return Math.min(...state.laps);
}

function start(state: StopwatchState, now: number, undo: StopwatchUndo | undefined): StopwatchState {
    return state.startedAt !== undefined ? { ...state, undo } : { ...state, startedAt: now, undo: undefined };
}

function pause(state: StopwatchState, now: number, undo: StopwatchUndo | undefined): StopwatchState {
    if (state.startedAt === undefined) return { ...state, undo };
    return { accumulated: elapsed(state, now), laps: state.laps };
}

function reset(state: StopwatchState, now: number, undo: StopwatchUndo | undefined): StopwatchState {
    const { startedAt, accumulated, laps } = state;
    if (startedAt === undefined && accumulated === 0 && laps.length === 0) return { ...state, undo };
    return {
        accumulated: 0,
        laps: [],
        undo: { startedAt, accumulated, laps: [...laps], expiresAt: now + UNDO_MS },
    };
}

function restore(state: StopwatchState, undo: StopwatchUndo | undefined): StopwatchState {
    if (!undo) return { ...state, undo: undefined };
    const { startedAt, accumulated, laps } = undo;
    return { startedAt, accumulated, laps };
}

export function reduceStopwatch(state: StopwatchState, action: StopwatchAction): StopwatchState {
    const undo = freshUndo(state.undo, action.now);
    switch (action.type) {
        case "start":
            return start(state, action.now, undo);
        case "pause":
            return pause(state, action.now, undo);
        case "lap":
            return { ...state, laps: [currentLap(state, action.now), ...state.laps], undo: undefined };
        case "reset":
            return reset(state, action.now, undo);
        case "undo":
            return restore(state, undo);
        case "expireUndo":
            return state.undo && !undo ? { ...state, undo: undefined } : state;
    }
}
