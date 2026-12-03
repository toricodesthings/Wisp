import {
    STOPWATCH_KEY,
    best,
    currentLap,
    elapsed,
    parseStopwatch,
    reduceStopwatch,
    type StopwatchState,
} from "./stopwatch.ts";
import { undoTimer } from "./undo.ts";

function load(): StopwatchState {
    try {
        return parseStopwatch(typeof localStorage === "undefined" ? null : localStorage.getItem(STOPWATCH_KEY));
    } catch {
        return parseStopwatch(null);
    }
}

const initial = load();
let state = $state.raw<StopwatchState>(initial);

const expireUndo = undoTimer(() => commit(reduceStopwatch(state, { type: "expireUndo", now: Date.now() })));

function commit(next: StopwatchState) {
    state = next;
    const snapshot = JSON.stringify({
        startedAt: state.startedAt,
        accumulated: state.accumulated,
        laps: state.laps,
    });
    try {
        if (typeof localStorage !== "undefined") localStorage.setItem(STOPWATCH_KEY, snapshot);
    } catch {
        // Storage may be unavailable.
    }
    expireUndo(state.undo?.expiresAt);
}

commit(initial);

export const stopwatch = {
    get state() {
        return state;
    },
    get running() {
        return state.startedAt !== undefined;
    },
    get laps() {
        return state.laps;
    },
    get hasUndo() {
        return Boolean(state.undo && Date.now() <= state.undo.expiresAt);
    },
    elapsed(nowMs = Date.now()) {
        return elapsed(state, nowMs);
    },
    currentLap(nowMs = Date.now()) {
        return currentLap(state, nowMs);
    },
    best() {
        return best(state);
    },
    toggle() {
        if (state.startedAt !== undefined) this.pause();
        else this.start();
    },
    start() {
        commit(reduceStopwatch(state, { type: "start", now: Date.now() }));
    },
    pause() {
        commit(reduceStopwatch(state, { type: "pause", now: Date.now() }));
    },
    lap() {
        commit(reduceStopwatch(state, { type: "lap", now: Date.now() }));
    },
    reset() {
        commit(reduceStopwatch(state, { type: "reset", now: Date.now() }));
    },
    undo() {
        commit(reduceStopwatch(state, { type: "undo", now: Date.now() }));
    },
};
