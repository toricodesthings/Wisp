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
        const accumulated =
            typeof d.accumulated === "number" && Number.isFinite(d.accumulated) && d.accumulated >= 0
                ? d.accumulated
                : 0;
        const startedAt = typeof d.startedAt === "number" && Number.isFinite(d.startedAt) ? d.startedAt : undefined;
        const laps = Array.isArray(d.laps)
            ? d.laps.filter((x): x is number => typeof x === "number" && Number.isFinite(x) && x >= 0)
            : [];
        return { accumulated, startedAt, laps };
    } catch {
        return initialStopwatch();
    }
}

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

export function reduceStopwatch(state: StopwatchState, action: StopwatchAction): StopwatchState {
    const cleanUndo = state.undo && action.now <= state.undo.expiresAt ? state.undo : undefined;
    switch (action.type) {
        case "start":
            if (state.startedAt !== undefined) return { ...state, undo: cleanUndo };
            return { ...state, startedAt: action.now, undo: undefined };
        case "pause":
            if (state.startedAt === undefined) return { ...state, undo: cleanUndo };
            return {
                accumulated: elapsed(state, action.now),
                laps: state.laps,
            };
        case "lap": {
            const lapMs = currentLap(state, action.now);
            return { ...state, laps: [lapMs, ...state.laps], undo: undefined };
        }
        case "reset": {
            if (state.startedAt === undefined && state.accumulated === 0 && state.laps.length === 0) {
                return { ...state, undo: cleanUndo };
            }
            return {
                accumulated: 0,
                laps: [],
                undo: {
                    startedAt: state.startedAt,
                    accumulated: state.accumulated,
                    laps: [...state.laps],
                    expiresAt: action.now + UNDO_MS,
                },
            };
        }
        case "undo":
            if (!cleanUndo) return { ...state, undo: undefined };
            return {
                startedAt: cleanUndo.startedAt,
                accumulated: cleanUndo.accumulated,
                laps: cleanUndo.laps,
            };
        case "expireUndo":
            return state.undo && !cleanUndo ? { ...state, undo: undefined } : state;
    }
}
