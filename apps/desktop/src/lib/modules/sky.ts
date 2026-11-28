import type { Hour, Phase, SunEvent } from "./weather.ts";

export const W = 688;
export const H = 170;
export const PAD = 24;
export const HZ = H - 30;
export const BAND = 36;
const LABEL_EM = 7;

const HOUR_MS = 3600_000;
const RAMPS = { dark: ["#8fb6e6", "#c9d6c8", "#ffc98a"], day: ["#2b6cb0", "#6f8a6a", "#b45f12"] } as const;

export type Mode = keyof typeof RAMPS;

// Fritsch–Carlson monotone cubic: no overshoot between samples, so flat stretches stay flat.
export function monotone(pts: [number, number][]): string {
    const n = pts.length;
    const d = pts.slice(1).map((p, i) => (p[1] - pts[i][1]) / (p[0] - pts[i][0]));
    const t = pts.map((_, i) =>
        i === 0 ? d[0] : i === n - 1 ? d[n - 2] : d[i - 1] * d[i] <= 0 ? 0 : (d[i - 1] + d[i]) / 2,
    );
    for (let i = 0; i < n - 1; i++) {
        if (d[i] === 0) {
            t[i] = t[i + 1] = 0;
            continue;
        }
        const a = t[i] / d[i];
        const b = t[i + 1] / d[i];
        const s = a * a + b * b;
        if (s > 9) {
            t[i] = (3 / Math.sqrt(s)) * a * d[i];
            t[i + 1] = (3 / Math.sqrt(s)) * b * d[i];
        }
    }
    let path = `M${pts[0][0]},${pts[0][1]}`;
    for (let i = 0; i < n - 1; i++) {
        const h = (pts[i + 1][0] - pts[i][0]) / 3;
        path += ` C${pts[i][0] + h},${pts[i][1] + t[i] * h} ${pts[i + 1][0] - h},${pts[i + 1][1] - t[i + 1] * h} ${pts[i + 1][0]},${pts[i + 1][1]}`;
    }
    return path;
}

export const pct = (c: number, min: number, max: number) => ((c - min) / (max - min || 1)) * 100;

const rgb = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
const mix = (a: string, b: string, t: number) =>
    `rgb(${rgb(a)
        .map((v, i) => Math.round(v + (rgb(b)[i] - v) * t))
        .join(" ")})`;

// One cool-to-warm ramp across the whole week, so a bar or a line segment says where it sits.
export function ramp(c: number, min: number, max: number, mode: Mode): string {
    const t = Math.min(1, Math.max(0, pct(c, min, max) / 100));
    const [a, b, z] = RAMPS[mode];
    return t < 0.5 ? mix(a, b, t * 2) : mix(b, z, (t - 0.5) * 2);
}

// Kept under the line when rain falls on a cold stretch, and above the axis either way.
export const veilLabelY = (veilY: number, lineY: number) => Math.min(HZ - 6, Math.max(veilY - 9, lineY + 18));

function seeded(seed: number) {
    return () => (seed = (seed * 16807) % 2147483647) / 2147483647;
}

const random = seeded(11);
const STARS = Array.from({ length: 36 }, () => ({
    x: PAD + random() * (W - 2 * PAD),
    y: 8 + random() * 40,
    r: 0.6 + random() * 0.5,
}));

export type ChartGeometry = ReturnType<typeof chartGeometry>;

export function chartGeometry(hours: Hour[], events: SunEvent[]) {
    const n = hours.length;
    const step = (W - PAD * 2) / (n - 1);
    const x = (i: number) => PAD + i * step;
    const temps = hours.map((h) => h.temp);
    const lo = Math.min(...temps);
    const hi = Math.max(...temps);
    const y = (c: number) => 54 + (1 - (c - lo) / (hi - lo || 1)) * 56;

    const pts = temps.map((c, i): [number, number] => [x(i), y(c)]);
    const line = monotone(pts);
    const area = `M0,${pts[0][1]} L${line.slice(1)} L${W},${pts[n - 1][1]} L${W},${HZ} L0,${HZ}Z`;

    const t0 = new Date(hours[0].time).getTime();
    const sun = events.map((e) => ({ ...e, h: (e.at - t0) / HOUR_MS })).filter((e) => e.h >= -4 && e.h <= n + 3);
    // A label that would run past the right edge flips to the left of its icon, so a late sunset never clips.
    const sunMarks = sun
        .filter((e) => e.h >= 0 && e.h <= n - 1)
        .map((e) => ({
            kind: e.kind,
            x: x(e.h),
            label: e.label,
            side: x(e.h) + 13 + e.label.length * LABEL_EM > W - 14 ? ("left" as const) : ("right" as const),
        }));

    const at = (h: number) => Math.min(1, Math.max(0, x(h) / W));
    const band = [{ offset: 0, night: hours[0].night }];
    for (const e of sun.filter((s) => s.h >= 0)) {
        const stops =
            e.kind === "sunset"
                ? [
                      { offset: at(e.h - 0.8), night: false },
                      { offset: at(e.h + 2.2), night: true },
                  ]
                : [
                      { offset: at(e.h - 2.2), night: true },
                      { offset: at(e.h + 1), night: false },
                  ];
        for (const s of stops) band.push({ ...s, offset: Math.max(band[band.length - 1].offset, s.offset) });
    }
    band.push({ offset: 1, night: band[band.length - 1].night });
    const dark = band
        .slice(1)
        .flatMap((b, i) => (b.night && band[i].night ? [[band[i].offset * W, b.offset * W]] : []));
    const stars = STARS.filter((s) => dark.some(([a, b]) => s.x >= a && s.x <= b));

    const wet = hours.map((h) => (h.precip >= 30 ? h.precip : 0));
    const last = wet.reduce((a, p, i) => (p > 0 ? i : a), -1);
    const yv = (p: number) => HZ - p * 0.3;
    let veil = "";
    let peak: { i: number; x: number; y: number; pct: number; phase: Phase } | null = null;
    if (last >= 0) {
        const vp = [[0, yv(wet[0])], ...wet.slice(0, last + 2).map((p, i) => [x(i), yv(p)])] as [number, number][];
        veil = `${monotone(vp)} L${x(last + 1)},${HZ} L0,${HZ}Z`;
        const i = wet.indexOf(Math.max(...wet));
        peak = { i, x: x(i), y: veilLabelY(yv(wet[i]), y(temps[i])), pct: wet[i], phase: hours[i].phase ?? "rain" };
    }

    const labels = hours.flatMap((h, i) => (i % 3 === 0 ? [{ i, x: x(i), y: y(h.temp) - 14, temp: h.temp }] : []));

    return { x, y, lo, hi, pts, line, area, veil, peak, sunMarks, glows: sun.map((e) => x(e.h)), band, stars, labels };
}
