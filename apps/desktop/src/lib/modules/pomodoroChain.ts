// Apart from pomodoro.ts so the chain's geometry stays out of the entry chunk.
import { TRACK_H, TRACK_X0, TRACK_X1 } from "./clock.ts";
import {
    isBreakPhase,
    phaseDurationMs,
    pomodoroLeft,
    pomodoroStatus,
    type PomodoroCadence,
    type PomodoroPhase,
    type PomodoroState,
} from "./pomodoro.ts";

export const CHAIN_H = TRACK_H;
export const CHAIN_Y = 24;
const CHAIN_GAP = 6;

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

type ChainDef = { kind: PomodoroPhase; round: number; min: number };

function chainDefs(cadence: PomodoroCadence): ChainDef[] {
    const defs: ChainDef[] = [];
    for (let r = 1; r <= cadence.rounds; r++) {
        defs.push({ kind: "focus", round: r, min: cadence.focusMin });
        if (r < cadence.rounds) defs.push({ kind: "shortBreak", round: r, min: cadence.breakMin });
    }
    defs.push({ kind: "longBreak", round: cadence.rounds, min: cadence.longMin });
    return defs;
}

function isDone(d: ChainDef, { phase, round }: PomodoroState): boolean {
    if (d.round !== round) return d.round < round;
    if (phase === "shortBreak") return d.kind === "focus";
    return phase === "longBreak" && d.kind !== "longBreak";
}

function liveState(d: ChainDef, state: PomodoroState): ChainSegment["state"] {
    if (isDone(d, state)) return "done";
    return d.kind === state.phase && d.round === state.round ? "active" : "upcoming";
}

const previewState = (index: number): ChainSegment["state"] => (index === 0 ? "previewFirst" : "preview");

function chainLabel(d: ChainDef): string | null {
    if (d.kind === "focus") return `${d.round}`;
    return d.kind === "longBreak" ? `${d.min} min` : null;
}

function elapsedFraction(state: PomodoroState, now: number): number {
    const total = phaseDurationMs(state);
    if (total <= 0) return 0;
    return Math.min(1, Math.max(0, (total - pomodoroLeft(state, now)) / total));
}

export function chainGeometry(state: PomodoroState, now: number, editing = false): ChainGeometry {
    const { cadence, phase, round } = state;
    const unstarted = editing || (pomodoroStatus(state, now) === "ready" && phase === "focus" && round === 1);
    const defs = chainDefs(cadence);
    const totalMin = defs.reduce((sum, d) => sum + d.min, 0);
    const gap = defs.length > 10 ? 4 : CHAIN_GAP;
    const usable = TRACK_X1 - TRACK_X0 - gap * (defs.length - 1);
    const frac = elapsedFraction(state, now);

    let cursor = TRACK_X0;
    let lanternX = TRACK_X0;
    let lanternLunar = false;
    const segments: ChainSegment[] = [];

    for (const [i, d] of defs.entries()) {
        const w = Math.max(6, (d.min / totalMin) * usable);
        const x0 = +cursor.toFixed(2);
        const x1 = +(cursor + w).toFixed(2);
        const segState = unstarted ? previewState(i) : liveState(d, state);
        let remX = x0;
        if (segState === "active") {
            remX = +(x0 + w * frac).toFixed(2);
            lanternX = remX;
            lanternLunar = isBreakPhase(d.kind);
        }
        segments.push({
            kind: d.kind,
            round: d.round,
            x0,
            x1,
            mid: +((x0 + x1) / 2).toFixed(2),
            h: d.kind === "focus" ? 6 : 4,
            state: segState,
            remX,
            label: chainLabel(d),
        });
        cursor += w + gap;
    }

    return { segments, lanternX, lanternLunar };
}
