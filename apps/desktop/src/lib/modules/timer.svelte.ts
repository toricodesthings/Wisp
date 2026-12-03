import { settings } from "../settings.svelte.ts";
import {
    TIMER_KEY,
    UNDO_MS,
    doneIsFresh,
    endsAt,
    left,
    parseTimer,
    progress,
    reduceTimer,
    status,
    type TimerState,
} from "./timer.ts";
import { undoTimer } from "./undo.ts";

function load(): TimerState {
    try {
        return parseTimer(
            typeof localStorage === "undefined" ? null : localStorage.getItem(TIMER_KEY),
            settings.timerPreset,
        );
    } catch {
        return parseTimer(null, settings.timerPreset);
    }
}

const initial = load();
let state = $state.raw<TimerState>(initial);
const doneListeners = new Set<(minutes: number) => void>();

export function onTimerDone(fn: (minutes: number) => void): () => void {
    doneListeners.add(fn);
    return () => doneListeners.delete(fn);
}

let doneId = 0;
const expireUndo = undoTimer(() => commit(reduceTimer(state, { type: "tick", now: Date.now() })));

function commit(next: TimerState) {
    state = next;
    const snapshot = JSON.stringify({
        preset: state.preset,
        durationMs: state.durationMs,
        endsAt: state.endsAt,
        pausedLeft: state.pausedLeft,
    });
    try {
        if (typeof localStorage !== "undefined") localStorage.setItem(TIMER_KEY, snapshot);
    } catch {
        // Storage may be unavailable.
    }
    clearTimeout(doneId);
    if (state.endsAt !== undefined) {
        const durationMinutes = Math.max(1, Math.round(state.durationMs / 60_000));
        const ends = state.endsAt;
        doneId = window.setTimeout(
            () => {
                const fresh = doneIsFresh(ends, Date.now());
                commit(reduceTimer(state, { type: "tick", now: Date.now() }));
                if (fresh) for (const fn of doneListeners) fn(durationMinutes);
            },
            Math.max(0, ends - Date.now()),
        );
    }
    expireUndo(state.undo?.expiresAt);
}

commit(initial);

export const timer = {
    get state() {
        return state;
    },
    get preset() {
        return state.preset;
    },
    get hasUndo() {
        return Boolean(state.undo && Date.now() <= state.undo.expiresAt);
    },
    status(nowMs = Date.now()) {
        return status(state, nowMs);
    },
    left(nowMs = Date.now()) {
        return left(state, nowMs);
    },
    endsAt(nowMs = Date.now()) {
        return endsAt(state, nowMs);
    },
    progress(nowMs = Date.now()) {
        return progress(state, nowMs);
    },
    toggle() {
        const cur = status(state, Date.now());
        if (cur === "running") this.pause();
        else if (cur === "paused") this.resume();
        else this.start();
    },
    start() {
        commit(reduceTimer(state, { type: "start", now: Date.now() }));
    },
    pause() {
        commit(reduceTimer(state, { type: "pause", now: Date.now() }));
    },
    resume() {
        commit(reduceTimer(state, { type: "resume", now: Date.now() }));
    },
    add5() {
        commit(reduceTimer(state, { type: "add5", now: Date.now() }));
        if (state.endsAt === undefined && state.pausedLeft === undefined) settings.timerPreset = state.preset;
    },
    reset() {
        commit(reduceTimer(state, { type: "reset", now: Date.now() }));
    },
    undo() {
        commit(reduceTimer(state, { type: "undo", now: Date.now() }));
    },
    setPreset(minutes: number) {
        settings.timerPreset = minutes;
        commit(reduceTimer(state, { type: "preset", minutes, now: Date.now() }));
    },
    setDuration(ms: number) {
        commit(reduceTimer(state, { type: "setDuration", ms, now: Date.now() }));
    },
};

export { UNDO_MS };
