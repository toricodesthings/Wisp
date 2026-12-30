import { isBreakPhase, type PomodoroPhase } from "../modules/pomodoro.ts";
import { clockText, shortDate } from "../time.ts";
import type { GlyphName } from "../ui/glyphs.ts";
import type { IconName } from "../ui/icons.ts";

export type PeekInput = {
    timer?: { active: boolean; leftMs: number } | null;
    pomodoro?: { active: boolean; leftMs: number; phase: PomodoroPhase } | null;
    stopwatch?: { running: boolean; elapsedMs: number } | null;
    media?: { playing: boolean; title: string; coverUrl?: string | null } | null;
    weather?: { temp: number; glyph: GlyphName } | null;
    now: Date;
    locale?: string;
};

export type PeekRight = {
    text: string;
    tone: "accent" | "lunar" | "ink" | "soft";
    truncate?: boolean;
    glyph?: GlyphName;
};

const pomoDisplay = (p: { leftMs: number; phase: PomodoroPhase }) => ({
    text: clockText(p.leftMs).main,
    tone: (isBreakPhase(p.phase) ? "lunar" : "accent") as "lunar" | "accent",
});

function ambientRight(input: PeekInput): PeekRight {
    if (input.media?.playing && input.media.title) {
        return { text: input.media.title, tone: "soft", truncate: true };
    }
    if (input.weather) {
        return { text: `${Math.round(input.weather.temp)}°`, tone: "ink", glyph: input.weather.glyph };
    }
    return { text: shortDate(input.now, input.locale), tone: "soft" };
}

export function peekRight(input: PeekInput): PeekRight {
    if (input.timer?.active) return { text: clockText(input.timer.leftMs).main, tone: "accent" };
    if (input.pomodoro?.active) return pomoDisplay(input.pomodoro);
    if (input.stopwatch?.running) return { text: clockText(input.stopwatch.elapsedMs).main, tone: "ink" };
    return ambientRight(input);
}

export type Live = { icon: IconName; art?: string; text: string | null; tone: "accent" | "lunar" | "ink" };

export function live(input: PeekInput): Live | null {
    if (input.timer?.active) return { icon: "timer", text: clockText(input.timer.leftMs).main, tone: "accent" };
    if (input.pomodoro?.active) return { icon: "pomodoro", ...pomoDisplay(input.pomodoro) };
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
