import type { Layout } from "../settings.ts";
import { clockText } from "../time.ts";

export type BottomSlot = "music" | "sound" | "none";

export function bottomSlot(sessionPresent: boolean, everPlayed: boolean, layout: Layout = "vertical"): BottomSlot {
    if (sessionPresent) return "music";
    if (layout === "horizon") return "sound";
    return everPlayed ? "none" : "sound";
}

export function currentPosition(
    positionMs: number,
    durationMs: number,
    updatedAt: number,
    playing: boolean,
    nowMs: number,
): number {
    const raw = playing ? positionMs + Math.max(0, nowMs - updatedAt) : positionMs;
    if (durationMs <= 0) return Math.max(0, raw);
    return Math.min(durationMs, Math.max(0, raw));
}

export type TrackTiming = {
    frac: number;
    elapsed: string;
    length: string;
    remaining: string;
};

export function trackTiming(posMs: number, durationMs: number): TrackTiming {
    const dur = Math.max(0, durationMs);
    const pos = dur > 0 ? Math.min(dur, Math.max(0, posMs)) : Math.max(0, posMs);
    return {
        frac: dur > 0 ? pos / dur : 0,
        elapsed: clockText(pos).main,
        length: clockText(dur).main,
        remaining: dur > 0 ? `-${clockText(dur - pos).main}` : "0:00",
    };
}
