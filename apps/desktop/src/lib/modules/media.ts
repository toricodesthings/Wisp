export type BottomSlot = "music" | "sound" | "none";

export function bottomSlot(sessionPresent: boolean, everPlayed: boolean): BottomSlot {
    if (sessionPresent) return "music";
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
