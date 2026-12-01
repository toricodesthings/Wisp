export const TIMER_KEY = "wisp.timer";
export const UNDO_MS = 5000;
export const PRESETS = [5, 15, 25] as const;
export const MIN_DURATION_MS = 1_000;
export const MAX_DURATION_MS = 10_800_000;
export const DONE_FRESH_MS = 10 * 60_000;

export function doneIsFresh(endsAt: number, now: number): boolean {
    return now - endsAt <= DONE_FRESH_MS;
}

export function isPreset(durationMs: number): number | null {
    for (const p of PRESETS) {
        if (durationMs === p * 60_000) return p;
    }
    return null;
}

export type TimerUndo = {
    preset: number;
    durationMs: number;
    endsAt?: number;
    pausedLeft?: number;
    expiresAt: number;
};

export type TimerState = {
    preset: number;
    durationMs: number;
    endsAt?: number;
    pausedLeft?: number;
    undo?: TimerUndo;
};

export type TimerStatus = "ready" | "running" | "paused" | "done";

export type TimerAction =
    | { type: "start"; now: number }
    | { type: "pause"; now: number }
    | { type: "resume"; now: number }
    | { type: "add5"; now: number }
    | { type: "reset"; now: number }
    | { type: "undo"; now: number }
    | { type: "preset"; minutes: number; now: number }
    | { type: "setDuration"; ms: number; now: number }
    | { type: "tick"; now: number };

export function initialTimer(preset = 25): TimerState {
    return { preset, durationMs: preset * 60_000 };
}

export function parseTimer(raw: string | null, fallbackPreset = 25): TimerState {
    if (!raw) return initialTimer(fallbackPreset);
    try {
        const d = JSON.parse(raw) as Record<string, unknown>;
        const preset =
            typeof d.preset === "number" && Number.isFinite(d.preset) && d.preset > 0
                ? Math.round(d.preset)
                : fallbackPreset;
        const durationMs =
            typeof d.durationMs === "number" && Number.isFinite(d.durationMs) && d.durationMs > 0
                ? d.durationMs
                : preset * 60_000;
        const endsAt = typeof d.endsAt === "number" && Number.isFinite(d.endsAt) ? d.endsAt : undefined;
        const pausedLeft =
            typeof d.pausedLeft === "number" && Number.isFinite(d.pausedLeft) && d.pausedLeft > 0
                ? d.pausedLeft
                : undefined;
        return { preset, durationMs, endsAt, pausedLeft };
    } catch {
        return initialTimer(fallbackPreset);
    }
}

export function status(state: Pick<TimerState, "endsAt" | "pausedLeft">, now: number): TimerStatus {
    if (state.endsAt !== undefined) return now >= state.endsAt ? "done" : "running";
    if (state.pausedLeft !== undefined) return "paused";
    return "ready";
}

export function left(state: TimerState, now: number): number {
    if (state.endsAt !== undefined) return Math.max(0, state.endsAt - now);
    if (state.pausedLeft !== undefined) return Math.max(0, state.pausedLeft);
    return state.durationMs;
}

export function endsAt(state: TimerState, now: number): number {
    if (state.endsAt !== undefined) return state.endsAt;
    return now + left(state, now);
}

export function progress(state: TimerState, now: number): number {
    if (status(state, now) === "ready" || state.durationMs <= 0) return 0;
    return Math.min(1, Math.max(0, left(state, now) / state.durationMs));
}

export function reduceTimer(state: TimerState, action: TimerAction): TimerState {
    const cleanUndo = state.undo && action.now <= state.undo.expiresAt ? state.undo : undefined;
    switch (action.type) {
        case "start": {
            const durationMs = state.durationMs > 0 ? state.durationMs : state.preset * 60_000;
            return { preset: state.preset, durationMs, endsAt: action.now + durationMs };
        }
        case "pause": {
            if (state.endsAt === undefined) return { ...state, undo: cleanUndo };
            const remaining = Math.max(0, state.endsAt - action.now);
            if (remaining === 0) return { preset: state.preset, durationMs: state.durationMs };
            return { preset: state.preset, durationMs: state.durationMs, pausedLeft: remaining };
        }
        case "resume": {
            if (state.pausedLeft === undefined) return { ...state, undo: cleanUndo };
            return { preset: state.preset, durationMs: state.durationMs, endsAt: action.now + state.pausedLeft };
        }
        case "add5": {
            const add = 5 * 60_000;
            if (state.endsAt !== undefined) {
                return { ...state, durationMs: state.durationMs + add, endsAt: state.endsAt + add, undo: undefined };
            }
            if (state.pausedLeft !== undefined) {
                return {
                    ...state,
                    durationMs: state.durationMs + add,
                    pausedLeft: state.pausedLeft + add,
                    undo: undefined,
                };
            }
            const nextMs = Math.min(MAX_DURATION_MS, state.durationMs + add);
            const nextPreset = nextMs % 60_000 === 0 ? nextMs / 60_000 : state.preset;
            return { preset: nextPreset, durationMs: nextMs };
        }
        case "reset": {
            if (state.endsAt === undefined && state.pausedLeft === undefined) return { ...state, undo: cleanUndo };
            const undo: TimerUndo = {
                preset: state.preset,
                durationMs: state.durationMs,
                endsAt: state.endsAt,
                pausedLeft: state.pausedLeft,
                expiresAt: action.now + UNDO_MS,
            };
            return { preset: state.preset, durationMs: state.durationMs, undo };
        }
        case "undo": {
            if (!cleanUndo) return { ...state, undo: undefined };
            return {
                preset: cleanUndo.preset,
                durationMs: cleanUndo.durationMs,
                endsAt: cleanUndo.endsAt,
                pausedLeft: cleanUndo.pausedLeft,
            };
        }
        case "preset": {
            const durationMs = action.minutes * 60_000;
            if (state.endsAt !== undefined || state.pausedLeft !== undefined) {
                return { preset: action.minutes, durationMs, endsAt: action.now + durationMs };
            }
            return { preset: action.minutes, durationMs };
        }
        case "setDuration": {
            const durationMs = Math.min(MAX_DURATION_MS, Math.max(MIN_DURATION_MS, Math.round(action.ms)));
            const matched = isPreset(durationMs);
            return { preset: matched ?? state.preset, durationMs };
        }
        case "tick": {
            if (state.endsAt !== undefined && action.now >= state.endsAt) {
                return { preset: state.preset, durationMs: state.durationMs };
            }
            return state.undo && !cleanUndo ? { ...state, undo: undefined } : state;
        }
    }
}
