import { TRACK_H, TRACK_X0, TRACK_X1 } from "./clock.ts";
import { UNDO_MS, status as countdownStatus } from "./timer.ts";

export const POMODORO_KEY = "wisp.pomodoro";
export const CHAIN_H = TRACK_H;
export const CHAIN_Y = 24;
const CHAIN_GAP = 6;

export type PomodoroCadence = {
    focusMin: number;
    breakMin: number;
    longMin: number;
    rounds: number;
};

export type PomodoroPreset = PomodoroCadence & {
    id: "classic" | "deep" | "ultradian";
    label: string;
    name: string;
};

export const POMODORO_PRESETS: readonly PomodoroPreset[] = [
    { id: "classic", label: "25 / 5", name: "Classic", focusMin: 25, breakMin: 5, longMin: 15, rounds: 4 },
    { id: "deep", label: "50 / 10", name: "Deep work", focusMin: 50, breakMin: 10, longMin: 20, rounds: 4 },
    { id: "ultradian", label: "90 / 20", name: "Ultradian", focusMin: 90, breakMin: 20, longMin: 30, rounds: 2 },
] as const;

export const DEFAULT_CADENCE: PomodoroCadence = {
    focusMin: 25,
    breakMin: 5,
    longMin: 15,
    rounds: 4,
};

export type PomodoroPhase = "focus" | "shortBreak" | "longBreak";
export type PomodoroStatus = "ready" | "running" | "paused" | "done";

export type PomodoroUndo = {
    phase: PomodoroPhase;
    round: number;
    endsAt?: number;
    pausedLeft?: number;
    expiresAt: number;
};

export type PomodoroState = {
    cadence: PomodoroCadence;
    phase: PomodoroPhase;
    round: number;
    endsAt?: number;
    pausedLeft?: number;
    undo?: PomodoroUndo;
};

export type PomodoroEvent = {
    finished: PomodoroPhase;
    next: PomodoroPhase;
    finishedRound: number;
    rounds: number;
    minutes: number;
    nextMinutes: number;
};

export type PomodoroAction =
    | { type: "start"; now: number }
    | { type: "pause"; now: number }
    | { type: "resume"; now: number }
    | { type: "skip"; now: number }
    | { type: "reset"; now: number }
    | { type: "undo"; now: number }
    | { type: "cadence"; cadence: PomodoroCadence; now: number }
    | { type: "tick"; now: number };

const clamp = (value: number, min: number, max: number, fallback: number): number =>
    typeof value === "number" && Number.isFinite(value) ? Math.min(max, Math.max(min, Math.round(value))) : fallback;

export function sanitizeCadence(input: Partial<PomodoroCadence> | null | undefined): PomodoroCadence {
    return {
        focusMin: clamp(input?.focusMin ?? DEFAULT_CADENCE.focusMin, 1, 180, DEFAULT_CADENCE.focusMin),
        breakMin: clamp(input?.breakMin ?? DEFAULT_CADENCE.breakMin, 1, 60, DEFAULT_CADENCE.breakMin),
        longMin: clamp(input?.longMin ?? DEFAULT_CADENCE.longMin, 1, 90, DEFAULT_CADENCE.longMin),
        rounds: clamp(input?.rounds ?? DEFAULT_CADENCE.rounds, 1, 8, DEFAULT_CADENCE.rounds),
    };
}

export function cadenceLabel(c: PomodoroCadence): string {
    return `${c.focusMin} / ${c.breakMin}`;
}

export function matchCadencePreset(c: PomodoroCadence): PomodoroPreset["id"] | "custom" {
    for (const p of POMODORO_PRESETS) {
        if (
            p.focusMin === c.focusMin &&
            p.breakMin === c.breakMin &&
            p.longMin === c.longMin &&
            p.rounds === c.rounds
        ) {
            return p.id;
        }
    }
    return "custom";
}

export function isBreakPhase(phase: PomodoroPhase): boolean {
    return phase === "shortBreak" || phase === "longBreak";
}

export function phaseMinutes(cadence: PomodoroCadence, phase: PomodoroPhase): number {
    if (phase === "focus") return cadence.focusMin;
    if (phase === "shortBreak") return cadence.breakMin;
    return cadence.longMin;
}

export function phaseDurationMs(state: Pick<PomodoroState, "cadence" | "phase">): number {
    return phaseMinutes(state.cadence, state.phase) * 60_000;
}

export function initialPomodoro(cadence: PomodoroCadence = DEFAULT_CADENCE): PomodoroState {
    return { cadence: sanitizeCadence(cadence), phase: "focus", round: 1 };
}

export function parsePomodoro(raw: string | null): PomodoroState {
    if (!raw) return initialPomodoro();
    try {
        const d = JSON.parse(raw) as Record<string, unknown>;
        const cadence = sanitizeCadence(
            d.cadence && typeof d.cadence === "object" ? (d.cadence as Partial<PomodoroCadence>) : undefined,
        );
        const phase: PomodoroPhase =
            d.phase === "shortBreak" || d.phase === "longBreak" || d.phase === "focus" ? d.phase : "focus";
        const round = clamp(typeof d.round === "number" ? d.round : 1, 1, cadence.rounds, 1);
        const endsAt = typeof d.endsAt === "number" && Number.isFinite(d.endsAt) ? d.endsAt : undefined;
        const pausedLeft =
            typeof d.pausedLeft === "number" && Number.isFinite(d.pausedLeft) && d.pausedLeft > 0
                ? Math.min(d.pausedLeft, phaseMinutes(cadence, phase) * 60_000)
                : undefined;
        return { cadence, phase, round, endsAt, pausedLeft };
    } catch {
        return initialPomodoro();
    }
}

export function pomodoroStatus(state: PomodoroState, now: number): PomodoroStatus {
    return countdownStatus(state, now);
}

export function pomodoroLeft(state: PomodoroState, now: number): number {
    if (state.endsAt !== undefined) return Math.max(0, state.endsAt - now);
    if (state.pausedLeft !== undefined) return Math.max(0, state.pausedLeft);
    return phaseDurationMs(state);
}

export function pomodoroEndsAt(state: PomodoroState, now: number): number {
    if (state.endsAt !== undefined) return state.endsAt;
    return now + pomodoroLeft(state, now);
}

export function pomodoroProgress(state: PomodoroState, now: number): number {
    const total = phaseDurationMs(state);
    if (pomodoroStatus(state, now) === "ready" || total <= 0) return 0;
    return Math.min(1, Math.max(0, pomodoroLeft(state, now) / total));
}

export function cycleTotalMs(c: PomodoroCadence): number {
    return (c.rounds * c.focusMin + Math.max(0, c.rounds - 1) * c.breakMin + c.longMin) * 60_000;
}

export function nextStep(state: Pick<PomodoroState, "cadence" | "phase" | "round">): {
    phase: PomodoroPhase;
    round: number;
    cycleDone: boolean;
} {
    if (state.phase === "focus") {
        if (state.round < state.cadence.rounds) return { phase: "shortBreak", round: state.round, cycleDone: false };
        return { phase: "longBreak", round: state.cadence.rounds, cycleDone: false };
    }
    if (state.phase === "shortBreak") {
        return { phase: "focus", round: Math.min(state.cadence.rounds, state.round + 1), cycleDone: false };
    }
    return { phase: "focus", round: 1, cycleDone: true };
}

export function completionEvent(state: Pick<PomodoroState, "cadence" | "phase" | "round">): PomodoroEvent {
    const next = nextStep(state);
    return {
        finished: state.phase,
        next: next.phase,
        finishedRound: state.round,
        rounds: state.cadence.rounds,
        minutes: phaseMinutes(state.cadence, state.phase),
        nextMinutes: phaseMinutes(state.cadence, next.phase),
    };
}

function enterNext(
    cadence: PomodoroCadence,
    next: { phase: PomodoroPhase; round: number },
    now: number,
    autoStart: boolean,
): PomodoroState {
    if (!autoStart) return { cadence, phase: next.phase, round: next.round };
    return {
        cadence,
        phase: next.phase,
        round: next.round,
        endsAt: now + phaseMinutes(cadence, next.phase) * 60_000,
    };
}

export function reducePomodoro(state: PomodoroState, action: PomodoroAction): PomodoroState {
    const cleanUndo = state.undo && action.now <= state.undo.expiresAt ? state.undo : undefined;
    switch (action.type) {
        case "start": {
            const ms = phaseDurationMs(state);
            return { cadence: state.cadence, phase: state.phase, round: state.round, endsAt: action.now + ms };
        }
        case "pause": {
            if (state.endsAt === undefined) return { ...state, undo: cleanUndo };
            const rem = Math.max(0, state.endsAt - action.now);
            if (rem === 0) return reducePomodoro(state, { type: "tick", now: action.now });
            return { cadence: state.cadence, phase: state.phase, round: state.round, pausedLeft: rem };
        }
        case "resume": {
            if (state.pausedLeft === undefined) return { ...state, undo: cleanUndo };
            return {
                cadence: state.cadence,
                phase: state.phase,
                round: state.round,
                endsAt: action.now + state.pausedLeft,
            };
        }
        case "skip": {
            const next = nextStep(state);
            return enterNext(state.cadence, next, action.now, !next.cycleDone && state.endsAt !== undefined);
        }
        case "reset": {
            const active =
                state.endsAt !== undefined ||
                state.pausedLeft !== undefined ||
                state.phase !== "focus" ||
                state.round !== 1;
            if (!active) return { ...state, undo: cleanUndo };
            return {
                cadence: state.cadence,
                phase: "focus",
                round: 1,
                undo: {
                    phase: state.phase,
                    round: state.round,
                    endsAt: state.endsAt,
                    pausedLeft: state.pausedLeft,
                    expiresAt: action.now + UNDO_MS,
                },
            };
        }
        case "undo": {
            if (!cleanUndo) return { ...state, undo: undefined };
            return {
                cadence: state.cadence,
                phase: cleanUndo.phase,
                round: cleanUndo.round,
                endsAt: cleanUndo.endsAt,
                pausedLeft: cleanUndo.pausedLeft,
            };
        }
        case "cadence": {
            return initialPomodoro(action.cadence);
        }
        case "tick": {
            if (state.endsAt !== undefined && action.now >= state.endsAt) {
                // Focus completion starts Break automatically; Break completion rests in ready so Focus never burns unattended.
                return enterNext(state.cadence, nextStep(state), action.now, state.phase === "focus");
            }
            return state.undo && !cleanUndo ? { ...state, undo: undefined } : state;
        }
    }
}

export type ChainSegment = {
    kind: PomodoroPhase;
    round: number;
    x0: number;
    x1: number;
    mid: number;
    h: number;
    state: "done" | "active" | "upcoming" | "previewFirst" | "preview";
    remX: number;
    label: string | null;
};

export type ChainGeometry = {
    segments: ChainSegment[];
    lanternX: number;
    lanternLunar: boolean;
};

export function chainGeometry(state: PomodoroState, now: number, editing = false): ChainGeometry {
    const { cadence, phase, round } = state;
    const status = pomodoroStatus(state, now);
    const unstarted = editing || (status === "ready" && phase === "focus" && round === 1);

    const defs: { kind: PomodoroPhase; round: number; min: number }[] = [];
    for (let r = 1; r <= cadence.rounds; r++) {
        defs.push({ kind: "focus", round: r, min: cadence.focusMin });
        if (r < cadence.rounds) defs.push({ kind: "shortBreak", round: r, min: cadence.breakMin });
    }
    defs.push({ kind: "longBreak", round: cadence.rounds, min: cadence.longMin });

    const totalMin = defs.reduce((sum, d) => sum + d.min, 0);
    const span = TRACK_X1 - TRACK_X0;
    const gap = defs.length > 10 ? 4 : CHAIN_GAP;
    const usable = span - gap * (defs.length - 1);

    const totalMs = phaseDurationMs(state);
    const leftMs = pomodoroLeft(state, now);
    const elapsedFrac = totalMs > 0 ? Math.min(1, Math.max(0, (totalMs - leftMs) / totalMs)) : 0;

    let cursor = TRACK_X0;
    let lanternX = TRACK_X0;
    let lanternLunar = false;
    const segments: ChainSegment[] = [];

    for (let i = 0; i < defs.length; i++) {
        const d = defs[i];
        const w = Math.max(6, (d.min / totalMin) * usable);
        const x0 = +cursor.toFixed(2);
        const x1 = +(cursor + w).toFixed(2);
        const mid = +((x0 + x1) / 2).toFixed(2);
        const h = d.kind === "focus" ? 6 : 4;

        let segState: ChainSegment["state"] = "upcoming";
        let remX = x0;

        if (unstarted) {
            segState = i === 0 ? "previewFirst" : "preview";
            if (i === 0) lanternX = x0;
        } else {
            const isActive = d.kind === phase && d.round === round;
            const isDone =
                d.round < round ||
                (d.round === round &&
                    ((phase === "shortBreak" && d.kind === "focus") ||
                        (phase === "longBreak" && d.kind !== "longBreak")));
            if (isDone) {
                segState = "done";
            } else if (isActive) {
                segState = "active";
                remX = +(x0 + w * elapsedFrac).toFixed(2);
                lanternX = remX;
                lanternLunar = isBreakPhase(d.kind);
            }
        }

        const label = d.kind === "focus" ? `${d.round}` : d.kind === "longBreak" ? `${d.min} min` : null;
        segments.push({ kind: d.kind, round: d.round, x0, x1, mid, h, state: segState, remX, label });
        cursor += w + gap;
    }

    return { segments, lanternX, lanternLunar };
}
