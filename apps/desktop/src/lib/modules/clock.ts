import { duration, parts, type ClockFormat } from "../time.ts";
import type { WeatherDaily } from "./weather.ts";

export type ClockTool = "clock" | "timer" | "pomodoro" | "stopwatch";

export const W = 688;
export const STAGE_H = 216;
export const HZ = 146;
export const PAD = 36;
export const X_RISE = 128;
export const X_SET = 560;
export const ARCH_H = 140;
export const NIGHT_DIP = 32;

export const TRACK_H = 64;
export const FUSE_Y = 22;
export const RIBBON_Y = 28;
export const TRACK_X0 = 64;
export const TRACK_X1 = W - 64;
export const SEG_GAP = 5;
export const MAX_SEGMENTS = 20;

export type Point = [number, number];

export function skyPoint(h: number, riseH: number, setH: number): Point {
    if (h <= riseH) {
        const v = riseH > 0 ? Math.min(1, Math.max(0, h / riseH)) : 0;
        return [+(PAD + v * (X_RISE - PAD)).toFixed(2), +(HZ + NIGHT_DIP * Math.cos((Math.PI / 2) * v)).toFixed(2)];
    }
    if (h <= setH) {
        const span = Math.max(0.01, setH - riseH);
        const u = (h - riseH) / span;
        return [+(X_RISE + u * (X_SET - X_RISE)).toFixed(2), +(HZ - ARCH_H * Math.sin(Math.PI * u)).toFixed(2)];
    }
    const span = Math.max(0.01, 24 - setH);
    const v = Math.min(1, Math.max(0, (h - setH) / span));
    return [+(X_SET + v * (W - PAD - X_SET)).toFixed(2), +(HZ + NIGHT_DIP * Math.sin((Math.PI / 2) * v)).toFixed(2)];
}

export function skyPath(h0: number, h1: number, riseH: number, setH: number, step = 0.15): string {
    const pts: string[] = [];
    for (let h = h0; h < h1; h += step) pts.push(skyPoint(h, riseH, setH).join(","));
    pts.push(skyPoint(h1, riseH, setH).join(","));
    return `M${pts.join(" L")}`;
}

export type HourDot = { h: number; x: number; y: number; r: number; lived: boolean };

export type SkyDomeGeometry = {
    night: boolean;
    now: Point;
    dayPath: string;
    nightLeft: string;
    nightRight: string;
    litPaths: string[];
    hourDots: HourDot[];
    midnightEnds: [Point, Point];
};

export function skyDomeGeometry(hours: number, riseH: number, setH: number): SkyDomeGeometry {
    const night = hours < riseH || hours >= setH;
    const now = skyPoint(hours, riseH, setH);
    const dayPath = skyPath(riseH, setH, riseH, setH);
    const nightLeft = skyPath(0, riseH, riseH, setH);
    const nightRight = skyPath(setH, 24, riseH, setH);
    const litPaths = night
        ? hours >= setH
            ? [skyPath(setH, hours, riseH, setH)]
            : [skyPath(setH, 24, riseH, setH), skyPath(0, hours, riseH, setH)]
        : [skyPath(riseH, hours, riseH, setH)];

    const hourDots: HourDot[] = [];
    const startH = Math.floor(riseH) + 1;
    const endH = Math.ceil(setH) - 1;
    for (let h = startH; h <= endH; h++) {
        const [x, y] = skyPoint(h, riseH, setH);
        hourDots.push({ h, x, y, r: h === 12 ? 2.4 : 1.5, lived: !night && h <= hours });
    }

    return {
        night,
        now,
        dayPath,
        nightLeft,
        nightRight,
        litPaths,
        hourDots,
        midnightEnds: [skyPoint(0, riseH, setH), skyPoint(24, riseH, setH)],
    };
}

export type SolarSummary = {
    riseH: number;
    setH: number;
    riseLabel: string;
    setLabel: string;
    city: string;
    event: "Sunrise" | "Sunset";
    countdown: string;
    night: boolean;
    meta: string;
};

export function solarSummary(
    daily: Pick<WeatherDaily, "sunrise" | "sunset">,
    now: Date,
    city: string,
    locale?: string,
    format?: ClockFormat,
): SolarSummary | null {
    const riseIso = daily.sunrise?.[0];
    const setIso = daily.sunset?.[0];
    if (!riseIso || !setIso) return null;

    const riseDate = new Date(riseIso);
    const setDate = new Date(setIso);
    const riseH = riseDate.getHours() + riseDate.getMinutes() / 60 + riseDate.getSeconds() / 3600;
    const setH = setDate.getHours() + setDate.getMinutes() / 60 + setDate.getSeconds() / 3600;

    const rp = parts(riseDate, locale, format);
    const sp = parts(setDate, locale, format);
    const riseLabel = rp.suffix ? `${rp.main} ${rp.suffix}` : rp.main;
    const setLabel = sp.suffix ? `${sp.main} ${sp.suffix}` : sp.main;

    const nowMs = now.getTime();
    let event: "Sunrise" | "Sunset";
    let countdown: string;
    let night: boolean;
    if (nowMs < riseDate.getTime()) {
        event = "Sunrise";
        countdown = duration(riseDate.getTime() - nowMs);
        night = true;
    } else if (nowMs < setDate.getTime()) {
        event = "Sunset";
        countdown = duration(setDate.getTime() - nowMs);
        night = false;
    } else {
        const nextRiseMs = daily.sunrise[1] ? new Date(daily.sunrise[1]).getTime() : riseDate.getTime() + 24 * 3600_000;
        event = "Sunrise";
        countdown = duration(Math.max(0, nextRiseMs - nowMs));
        night = true;
    }

    return {
        riseH,
        setH,
        riseLabel,
        setLabel,
        city,
        event,
        countdown,
        night,
        meta: `${city} · ${event} in ${countdown}`,
    };
}

export function fuseSteps(spanMin: number): { tick: number; label: number } {
    if (spanMin <= 5) return { tick: 0.5, label: 1 };
    if (spanMin <= 10) return { tick: 1, label: 2 };
    if (spanMin <= 35) return { tick: 1, label: 5 };
    if (spanMin <= 65) return { tick: 5, label: 15 };
    if (spanMin <= 125) return { tick: 5, label: 30 };
    return { tick: 15, label: 30 };
}

export type FuseTick = { x: number; major: boolean };
export type FuseLabel = { x: number; text: string };
export type FuseGeometry = {
    scaleMax: number;
    ticks: FuseTick[];
    labels: FuseLabel[];
    litA: number;
    litB: number;
    handleX: number;
};

type FuseMarks = { ticks: FuseTick[]; labels: FuseLabel[] };
type FuseScale = { x: (min: number) => number; scaleMax: number; tick: number; label: number; steps: number };

/** A timer not yet started counts minutes from zero. */
function durationMarks({ x, tick, label, steps }: FuseScale): FuseMarks {
    const marks: FuseMarks = { ticks: [], labels: [] };
    for (let idx = 0; idx <= steps; idx++) {
        const m = +(idx * tick).toFixed(4);
        const onLabel = Math.abs(m % label) < 1e-3;
        marks.ticks.push({ x: x(m), major: onLabel || idx === 0 || idx === steps });
        if (onLabel) marks.labels.push({ x: x(m), text: m === 0 ? "0" : `${Math.round(m)}m` });
    }
    return marks;
}

/** A started timer shows wall-clock times. */
function clockMarks(scale: FuseScale, startMin: number, locale?: string, format?: ClockFormat): FuseMarks {
    const { x, scaleMax, tick, label, steps } = scale;
    const marks: FuseMarks = { ticks: [], labels: [] };
    for (let idx = 0; idx <= steps; idx++) {
        const m = +(idx * tick).toFixed(4);
        const mod = (((startMin + m) % label) + label) % label;
        const onLabel = mod < 1e-3 || Math.abs(mod - label) < 1e-3;
        marks.ticks.push({ x: x(m), major: onLabel || idx === 0 || idx === steps });
    }
    const firstLabel = Math.ceil(startMin / label) * label;
    for (let absMin = firstLabel; absMin <= startMin + scaleMax + 1e-3; absMin += label) {
        const mins = ((Math.round(absMin) % 1440) + 1440) % 1440;
        const at = new Date(2026, 0, 1, Math.floor(mins / 60), mins % 60);
        marks.labels.push({ x: x(absMin - startMin), text: parts(at, locale, format).main });
    }
    return marks;
}

export function fuseGeometry(opts: {
    totalMin: number;
    spentMin: number;
    startMin: number;
    unstarted: boolean;
    locale?: string;
    format?: ClockFormat;
}): FuseGeometry {
    const { totalMin, spentMin, startMin, unstarted, locale, format } = opts;
    const scaleMax = unstarted ? Math.max(60, Math.ceil(totalMin / 15) * 15) : Math.max(1 / 60, totalMin);
    const x = (min: number) =>
        +(TRACK_X0 + (Math.min(scaleMax, Math.max(0, min)) / scaleMax) * (TRACK_X1 - TRACK_X0)).toFixed(2);
    const { tick, label } = fuseSteps(scaleMax);
    const scale = { x, scaleMax, tick, label, steps: Math.max(1, Math.round(scaleMax / tick)) };
    const { ticks, labels } = unstarted ? durationMarks(scale) : clockMarks(scale, startMin, locale, format);
    const litB = x(totalMin);
    const litA = unstarted ? x(0) : x(spentMin);
    return { scaleMax, ticks, labels, litA, litB, handleX: unstarted ? litB : litA };
}

export type RibbonSegment = {
    lapNumber: number;
    ms: number;
    x0: number;
    x1: number;
    midX: number;
    best: boolean;
};

export type SplitRibbonGeometry = {
    segments: RibbonSegment[];
    liveX0: number;
    liveX1: number;
    tipX: number;
    overflowed: boolean;
};

export function splitRibbonGeometry(
    lapsChronoMs: number[],
    liveMs: number,
    bestMs: number | null,
): SplitRibbonGeometry {
    const span = TRACK_X1 - TRACK_X0;
    if (lapsChronoMs.length === 0) {
        const liveSec = Math.max(0, liveMs) / 1000;
        const frac = liveMs > 0 ? 0.72 * (1 - Math.exp(-liveSec / 45)) : 0;
        const tipX = +(TRACK_X0 + span * frac).toFixed(2);
        return { segments: [], liveX0: TRACK_X0, liveX1: tipX, tipX, overflowed: false };
    }

    const overflowed = lapsChronoMs.length > MAX_SEGMENTS;
    const startIdx = overflowed ? lapsChronoMs.length - MAX_SEGMENTS : 0;
    const visible = lapsChronoMs.slice(startIdx);
    const activeW = span * 0.84;
    const durations = [...visible, Math.max(0, liveMs)];
    const usableW = activeW - SEG_GAP * (durations.length - 1);
    const totalMs = durations.reduce((a, b) => a + b, 0);
    const minW = Math.min(10, usableW / durations.length);

    const raw = durations.map((ms) =>
        Math.max(minW, totalMs > 0 ? (ms / totalMs) * usableW : usableW / durations.length),
    );
    const rawSum = raw.reduce((a, b) => a + b, 0);
    const scale = rawSum > usableW ? usableW / rawSum : 1;

    const segments: RibbonSegment[] = [];
    let cursor = TRACK_X0;
    let liveX0 = TRACK_X0;
    let liveX1 = TRACK_X0;

    for (let i = 0; i < durations.length; i++) {
        const w = raw[i] * scale;
        const x0 = +cursor.toFixed(2);
        const x1 = +(cursor + w).toFixed(2);
        if (i === durations.length - 1) {
            liveX0 = x0;
            liveX1 = x1;
        } else {
            const ms = visible[i];
            segments.push({
                lapNumber: startIdx + i + 1,
                ms,
                x0,
                x1,
                midX: +((x0 + x1) / 2).toFixed(2),
                best: bestMs !== null && ms === bestMs,
            });
        }
        cursor += w + SEG_GAP;
    }

    return { segments, liveX0, liveX1, tipX: liveX1, overflowed };
}
