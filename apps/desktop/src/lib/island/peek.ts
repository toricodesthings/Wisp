import { clockText, shortDate } from "../time.ts";
import type { IconName } from "../ui/icons.ts";

export type PeekInput = {
    timer?: { active: boolean; leftMs: number } | null;
    stopwatch?: { running: boolean; elapsedMs: number } | null;
    media?: { playing: boolean; title: string; coverUrl?: string | null } | null;
    weather?: { temp: number } | null;
    now: Date;
    locale?: string;
};

export type PeekRight = {
    text: string;
    tone: "accent" | "ink" | "soft";
    truncate?: boolean;
};

export function peekRight(input: PeekInput): PeekRight {
    if (input.timer?.active) {
        return { text: clockText(input.timer.leftMs).main, tone: "accent" };
    }
    if (input.stopwatch?.running) {
        return { text: clockText(input.stopwatch.elapsedMs).main, tone: "ink" };
    }
    if (input.media?.playing && input.media.title) {
        return { text: input.media.title, tone: "soft", truncate: true };
    }
    if (input.weather) {
        return { text: `${Math.round(input.weather.temp)}°`, tone: "ink" };
    }
    return { text: shortDate(input.now, input.locale), tone: "soft" };
}

export type Live = { icon: IconName; art?: string; text: string | null; tone: "accent" | "ink" };

export function live(input: PeekInput): Live | null {
    if (input.timer?.active) return { icon: "timer", text: clockText(input.timer.leftMs).main, tone: "accent" };
    if (input.stopwatch?.running)
        return { icon: "stopwatch", text: clockText(input.stopwatch.elapsedMs).main, tone: "ink" };
    if (input.media?.playing) {
        return {
            icon: "music",
            ...(input.media.coverUrl ? { art: input.media.coverUrl } : {}),
            text: null,
            tone: "ink",
        };
    }
    return null;
}
