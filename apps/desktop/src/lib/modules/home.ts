import type { TimerStatus } from "./timer.ts";
import type { Glyph } from "./weather.ts";

export const DIAL_SIZE = 68;
export const DIAL_CX = 34;
export const DIAL_CY = 34;
export const CREST_W = 204;
export const CREST_H = 138;
export const MAX_RING_LAPS = 8;

const DIAL_R = 28.5;
const WEATHER_R = 29;
const WEATHER_A0 = -125;
const WEATHER_A1 = 125;
const CREST_CX = CREST_W / 2;
const CREST_CY = 112;
const CREST_R = 102;
const CREST_A0 = -58;
const CREST_A1 = 58;

export type Point = [number, number];

export type DialTick = {
    x1: number;
    y1: number;
    x2: number;
    y2: number;
    cardinal: boolean;
};

export function polar(cx: number, cy: number, r: number, deg: number): Point {
    const a = ((deg - 90) * Math.PI) / 180;
    return [+(cx + r * Math.cos(a)).toFixed(2), +(cy + r * Math.sin(a)).toFixed(2)];
}

export function arcPath(cx: number, cy: number, r: number, a0: number, a1: number): string {
    const [x0, y0] = polar(cx, cy, r, a0);
    const [x1, y1] = polar(cx, cy, r, a1);
    const large = Math.abs(a1 - a0) > 180 ? 1 : 0;
    const sweep = a1 >= a0 ? 1 : 0;
    return `M${x0},${y0} A${r},${r} 0 ${large} ${sweep} ${x1},${y1}`;
}

const DIAL_TICKS: DialTick[] = Array.from({ length: 12 }, (_, i) => {
    const [x1, y1] = polar(DIAL_CX, DIAL_CY, DIAL_R - 4.2, i * 30);
    const [x2, y2] = polar(DIAL_CX, DIAL_CY, DIAL_R - 2.2, i * 30);
    return { x1, y1, x2, y2, cardinal: i % 3 === 0 };
});

export type TimerRingGeometry = {
    sweep: number;
    arc: string;
    tip: Point;
    ticks: DialTick[];
};

export function timerRingGeometry(status: TimerStatus, frac: number): TimerRingGeometry {
    const sweep = status === "ready" ? 270 : Math.max(12, Math.min(352, frac * 360));
    return {
        sweep,
        arc: arcPath(DIAL_CX, DIAL_CY, DIAL_R, 0, sweep),
        tip: polar(DIAL_CX, DIAL_CY, DIAL_R, sweep),
        ticks: DIAL_TICKS,
    };
}

export type StopwatchRingSegment = {
    arc: string;
    best: boolean;
};

export type StopwatchRingGeometry = {
    segments: StopwatchRingSegment[];
    liveArc: string;
    tip: Point | null;
    ticks: DialTick[];
};

export function stopwatchRingGeometry(
    lapsChronoMs: number[],
    liveMs: number,
    bestMs: number | null,
): StopwatchRingGeometry {
    const safeLive = Math.max(0, liveMs);
    if (lapsChronoMs.length === 0) {
        if (safeLive === 0) {
            return { segments: [], liveArc: "", tip: null, ticks: DIAL_TICKS };
        }
        const liveSec = safeLive / 1000;
        const sweep = Math.max(8, 260 * (1 - Math.exp(-liveSec / 45)));
        return {
            segments: [],
            liveArc: arcPath(DIAL_CX, DIAL_CY, DIAL_R, 0, sweep),
            tip: polar(DIAL_CX, DIAL_CY, DIAL_R, sweep),
            ticks: DIAL_TICKS,
        };
    }

    const visible = lapsChronoMs.slice(-MAX_RING_LAPS);
    const span = 310;
    const gap = 8;
    const durations = [...visible, safeLive];
    const avail = span - gap * visible.length;
    const totalMs = durations.reduce((a, b) => a + b, 0);
    const minDeg = Math.min(24, avail / durations.length);
    const raw = durations.map((ms) =>
        Math.max(minDeg, totalMs > 0 ? (ms / totalMs) * avail : avail / durations.length),
    );
    const rawSum = raw.reduce((a, b) => a + b, 0);
    const scale = rawSum > avail ? avail / rawSum : 1;

    const segments: StopwatchRingSegment[] = [];
    let a = 0;
    for (let i = 0; i < visible.length; i++) {
        const da = raw[i] * scale;
        segments.push({
            arc: arcPath(DIAL_CX, DIAL_CY, DIAL_R, a, a + da),
            best: bestMs !== null && visible[i] === bestMs,
        });
        a += da + gap;
    }
    const liveDa = raw[visible.length] * scale;
    const liveArc = arcPath(DIAL_CX, DIAL_CY, DIAL_R, a, a + liveDa);
    const tip = polar(DIAL_CX, DIAL_CY, DIAL_R, a + liveDa);

    return { segments, liveArc, tip, ticks: DIAL_TICKS };
}

export type WeatherRingGeometry = {
    trackArc: string;
    nowAngle: number;
    nowPoint: Point;
    pct: number;
};

export function weatherRingGeometry(temp: number, lo: number, hi: number): WeatherRingGeometry {
    const pct = hi <= lo ? 0.5 : Math.max(0.04, Math.min(0.96, (temp - lo) / (hi - lo)));
    const nowAngle = +(WEATHER_A0 + pct * (WEATHER_A1 - WEATHER_A0)).toFixed(2);
    return {
        trackArc: arcPath(DIAL_CX, DIAL_CY, WEATHER_R, WEATHER_A0, WEATHER_A1),
        nowAngle,
        nowPoint: polar(DIAL_CX, DIAL_CY, WEATHER_R, nowAngle),
        pct,
    };
}

export const CREST_FULL_ARC = arcPath(CREST_CX, CREST_CY, CREST_R, CREST_A0, CREST_A1);
export const CREST_STAR: Point = polar(CREST_CX, CREST_CY, CREST_R, 0);

export type CrestGeometry = {
    night: boolean;
    fullArc: string;
    litArc: string;
    star: Point;
    now: Point;
    nowAngle: number;
};

export function crestGeometry(hours: number, riseH: number, setH: number): CrestGeometry {
    const night = hours < riseH || hours >= setH;
    const frac = night
        ? (hours >= setH ? hours - setH : 24 - setH + hours) / (24 - setH + riseH || 1)
        : (hours - riseH) / (setH - riseH || 1);
    const u = Math.max(0.05, Math.min(0.95, frac));
    const nowAngle = +(CREST_A0 + u * (CREST_A1 - CREST_A0)).toFixed(2);
    return {
        night,
        fullArc: CREST_FULL_ARC,
        litArc: arcPath(CREST_CX, CREST_CY, CREST_R, CREST_A0, nowAngle),
        star: CREST_STAR,
        now: polar(CREST_CX, CREST_CY, CREST_R, nowAngle),
        nowAngle,
    };
}

const WEATHER_WASH: Record<Glyph, string> = {
    rain: "var(--wx-rain)",
    snow: "var(--wx-snow)",
    cloud: "var(--atmos-fog)",
    partly: "var(--wx-sun)",
    sun: "var(--wx-sun)",
};

export function weatherWash(glyph: Glyph): string {
    return WEATHER_WASH[glyph] ?? "var(--sky-calm)";
}
