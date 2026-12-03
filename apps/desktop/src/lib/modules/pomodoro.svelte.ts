import {
    POMODORO_KEY,
    cadenceLabel,
    completionEvent,
    cycleTotalMs,
    parsePomodoro,
    phaseDurationMs,
    pomodoroEndsAt,
    pomodoroLeft,
    pomodoroProgress,
    pomodoroStatus,
    reducePomodoro,
    type PomodoroCadence,
    type PomodoroEvent,
    type PomodoroState,
} from "./pomodoro.ts";
import { doneIsFresh } from "./timer.ts";
import { undoTimer } from "./undo.ts";

function loadPomodoro(): PomodoroState {
    try {
        return parsePomodoro(typeof localStorage === "undefined" ? null : localStorage.getItem(POMODORO_KEY));
    } catch {
        return parsePomodoro(null);
    }
}

const initial = loadPomodoro();
let state = $state.raw<PomodoroState>(initial);
const listeners = new Set<(event: PomodoroEvent) => void>();

export function onPomodoroDone(fn: (event: PomodoroEvent) => void): () => void {
    listeners.add(fn);
    return () => listeners.delete(fn);
}

let phaseTimeout = 0;
const scheduleUndoExpiry = undoTimer(() => save(reducePomodoro(state, { type: "tick", now: Date.now() })));

function save(next: PomodoroState) {
    state = next;
    try {
        if (typeof localStorage !== "undefined") {
            localStorage.setItem(
                POMODORO_KEY,
                JSON.stringify({
                    cadence: state.cadence,
                    phase: state.phase,
                    round: state.round,
                    endsAt: state.endsAt,
                    pausedLeft: state.pausedLeft,
                }),
            );
        }
    } catch {
        // Storage may be unavailable.
    }
    clearTimeout(phaseTimeout);
    if (state.endsAt !== undefined) {
        const ends = state.endsAt;
        const ev = completionEvent(state);
        phaseTimeout = window.setTimeout(
            () => {
                const now = Date.now();
                const fresh = doneIsFresh(ends, now);
                save(reducePomodoro(state, { type: "tick", now }));
                if (fresh) for (const fn of listeners) fn(ev);
            },
            Math.max(0, ends - Date.now()),
        );
    }
    scheduleUndoExpiry(state.undo?.expiresAt);
}

save(initial);

export const pomodoro = {
    get state() {
        return state;
    },
    get cadence() {
        return state.cadence;
    },
    get label() {
        return cadenceLabel(state.cadence);
    },
    get hasUndo() {
        return state.undo !== undefined && Date.now() <= state.undo.expiresAt;
    },
    status: (nowMs = Date.now()) => pomodoroStatus(state, nowMs),
    left: (nowMs = Date.now()) => pomodoroLeft(state, nowMs),
    endsAt: (nowMs = Date.now()) => pomodoroEndsAt(state, nowMs),
    progress: (nowMs = Date.now()) => pomodoroProgress(state, nowMs),
    phaseDurationMs: () => phaseDurationMs(state),
    cycleTotalMs: () => cycleTotalMs(state.cadence),
    toggle() {
        const now = Date.now();
        const cur = pomodoroStatus(state, now);
        const type = cur === "running" ? "pause" : cur === "paused" ? "resume" : "start";
        save(reducePomodoro(state, { type, now }));
    },
    start: () => save(reducePomodoro(state, { type: "start", now: Date.now() })),
    pause: () => save(reducePomodoro(state, { type: "pause", now: Date.now() })),
    resume: () => save(reducePomodoro(state, { type: "resume", now: Date.now() })),
    skip: () => save(reducePomodoro(state, { type: "skip", now: Date.now() })),
    reset: () => save(reducePomodoro(state, { type: "reset", now: Date.now() })),
    undo: () => save(reducePomodoro(state, { type: "undo", now: Date.now() })),
    setCadence: (cadence: PomodoroCadence) =>
        save(reducePomodoro(state, { type: "cadence", cadence, now: Date.now() })),
};
