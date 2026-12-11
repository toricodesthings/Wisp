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

const utf8 = new TextEncoder();

export function trackHash(title: string, artist: string, durationMs: number): number {
    const PRIME = 0x0000_0100_0000_01b3n;
    let h = 0xcbf2_9ce4_8422_2325n;
    const feed = (b: number) => {
        h = BigInt.asUintN(64, (h ^ BigInt(b)) * PRIME);
    };
    const feedAsciiLower = (s: string) => {
        for (const b of utf8.encode(s.trim())) feed(b >= 0x41 && b <= 0x5a ? b + 0x20 : b);
    };
    feedAsciiLower(title);
    feed(0);
    feedAsciiLower(artist);
    feed(0);
    let secs = BigInt(Math.max(0, Math.floor(durationMs / 1000)));
    for (let i = 0; i < 8; i++) {
        feed(Number(secs & 0xffn));
        secs >>= 8n;
    }
    return Number(h & 0x001f_ffff_ffff_ffffn);
}
