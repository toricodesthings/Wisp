import { finite, freshUndo, positive } from "./parse.ts";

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
        const preset = Math.round(positive(d.preset) ?? fallbackPreset);
        return {
            preset,
            durationMs: positive(d.durationMs) ?? preset * 60_000,
            endsAt: finite(d.endsAt),
            pausedLeft: positive(d.pausedLeft),
        };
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

const started = (preset: number, durationMs: number, now: number): TimerState => ({
    preset,
    durationMs,
    endsAt: now + durationMs,
});

const idle = (state: TimerState): boolean => state.endsAt === undefined && state.pausedLeft === undefined;

function start({ preset, durationMs }: TimerState, now: number): TimerState {
    return started(preset, durationMs > 0 ? durationMs : preset * 60_000, now);
}

function pause(state: TimerState, now: number, undo: TimerUndo | undefined): TimerState {
    if (state.endsAt === undefined) return { ...state, undo };
    const { preset, durationMs } = state;
    const remaining = Math.max(0, state.endsAt - now);
    return remaining === 0 ? { preset, durationMs } : { preset, durationMs, pausedLeft: remaining };
}

function resume(state: TimerState, now: number, undo: TimerUndo | undefined): TimerState {
    if (state.pausedLeft === undefined) return { ...state, undo };
    return { preset: state.preset, durationMs: state.durationMs, endsAt: now + state.pausedLeft };
}

function add5(state: TimerState): TimerState {
    const add = 5 * 60_000;
    if (idle(state)) {
        const durationMs = Math.min(MAX_DURATION_MS, state.durationMs + add);
        return { preset: durationMs % 60_000 === 0 ? durationMs / 60_000 : state.preset, durationMs };
    }
    const next = { ...state, durationMs: state.durationMs + add, undo: undefined };
    if (state.endsAt !== undefined) return { ...next, endsAt: state.endsAt + add };
    return { ...next, pausedLeft: (state.pausedLeft ?? 0) + add };
}

function reset(state: TimerState, now: number, undo: TimerUndo | undefined): TimerState {
    if (idle(state)) return { ...state, undo };
    const { preset, durationMs, endsAt, pausedLeft } = state;
    return { preset, durationMs, undo: { preset, durationMs, endsAt, pausedLeft, expiresAt: now + UNDO_MS } };
}

function restore(state: TimerState, undo: TimerUndo | undefined): TimerState {
    if (!undo) return { ...state, undo: undefined };
    const { preset, durationMs, endsAt, pausedLeft } = undo;
    return { preset, durationMs, endsAt, pausedLeft };
}

function pick(state: TimerState, minutes: number, now: number): TimerState {
    const durationMs = minutes * 60_000;
    return idle(state) ? { preset: minutes, durationMs } : started(minutes, durationMs, now);
}

function setDuration(state: TimerState, ms: number): TimerState {
    const durationMs = Math.min(MAX_DURATION_MS, Math.max(MIN_DURATION_MS, Math.round(ms)));
    return { preset: isPreset(durationMs) ?? state.preset, durationMs };
}

function expire(state: TimerState, now: number, undo: TimerUndo | undefined): TimerState {
    if (state.endsAt !== undefined && now >= state.endsAt) {
        return { preset: state.preset, durationMs: state.durationMs };
    }
    return state.undo && !undo ? { ...state, undo: undefined } : state;
}

export function reduceTimer(state: TimerState, action: TimerAction): TimerState {
    const undo = freshUndo(state.undo, action.now);
    switch (action.type) {
        case "start":
            return start(state, action.now);
        case "pause":
            return pause(state, action.now, undo);
        case "resume":
            return resume(state, action.now, undo);
        case "add5":
            return add5(state);
        case "reset":
            return reset(state, action.now, undo);
        case "undo":
            return restore(state, undo);
        case "preset":
            return pick(state, action.minutes, action.now);
        case "setDuration":
            return setDuration(state, action.ms);
        case "tick":
            return expire(state, action.now, undo);
    }
}
