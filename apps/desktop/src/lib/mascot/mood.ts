import type { EmotionName } from "./rig.ts";

export type MoodInput = {
    expressions: boolean;
    glance: boolean;
    night: boolean;
    idleS: number;
    sleepAtNight: boolean;
    timerRunning: boolean;
    playStartedAt: number | null;
    now: number;
};

export function isNight(date: Date): boolean {
    const h = date.getHours();
    return h >= 23 || h < 6;
}

export function mood(input: MoodInput): EmotionName {
    if (!input.expressions) return "neutral";
    if (input.glance) return "happy";
    if (input.sleepAtNight && input.night && input.idleS >= 300) return "asleep";
    if (input.timerRunning) return "focused";
    if (input.playStartedAt !== null && input.now >= input.playStartedAt && input.now - input.playStartedAt < 1500) {
        return "happy";
    }
    return "neutral";
}
