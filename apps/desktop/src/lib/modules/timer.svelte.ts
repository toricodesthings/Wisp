import { settings } from "../settings.svelte.ts";
import {
    TIMER_KEY,
    UNDO_MS,
    endsAt,
    left,
    parseTimer,
    progress,
    reduceTimer,
    status,
    type TimerState,
} from "./timer.ts";
import { watchUndo } from "./undo.svelte.ts";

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

let state = $state<TimerState>(load());
const doneListeners = new Set<(minutes: number) => void>();

export function onTimerDone(fn: (minutes: number) => void): () => void {
    doneListeners.add(fn);
    return () => doneListeners.delete(fn);
}

$effect.root(() => {
    $effect(() => {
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
    });

    $effect(() => {
        if (state.endsAt === undefined) return;
        const delay = Math.max(0, state.endsAt - Date.now());
        const durationMinutes = Math.max(1, Math.round(state.durationMs / 60_000));
        const id = window.setTimeout(() => {
            state = reduceTimer(state, { type: "tick", now: Date.now() });
            for (const fn of doneListeners) fn(durationMinutes);
        }, delay);
        return () => clearTimeout(id);
    });

    watchUndo(
        () => state.undo?.expiresAt,
        () => (state = reduceTimer(state, { type: "tick", now: Date.now() })),
    );
});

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
        state = reduceTimer(state, { type: "start", now: Date.now() });
    },
    pause() {
        state = reduceTimer(state, { type: "pause", now: Date.now() });
    },
    resume() {
        state = reduceTimer(state, { type: "resume", now: Date.now() });
    },
    add5() {
        state = reduceTimer(state, { type: "add5", now: Date.now() });
        if (state.endsAt === undefined && state.pausedLeft === undefined) settings.timerPreset = state.preset;
    },
    reset() {
        state = reduceTimer(state, { type: "reset", now: Date.now() });
    },
    undo() {
        state = reduceTimer(state, { type: "undo", now: Date.now() });
    },
    setPreset(minutes: number) {
        settings.timerPreset = minutes;
        state = reduceTimer(state, { type: "preset", minutes, now: Date.now() });
    },
};

export { UNDO_MS };
