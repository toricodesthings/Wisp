export const WAVE_BUCKETS = 78;

export type SilkWaveVariant = "full" | "mini" | "ribbon";

export type SilkWaveOptions = {
    width?: number;
    height?: number;
    samples?: number;
    mini?: boolean;
    variant?: SilkWaveVariant;
};

type VariantPreset = {
    width: number;
    height: number;
    samples: number;
    amp: number;
    barCount: number;
    barW: number;
    minH: number;
};

const PRESETS: Record<SilkWaveVariant, VariantPreset> = {
    full: { width: 632, height: 72, samples: 78, amp: 34, barCount: 78, barW: 2.6, minH: 3.4 },
    mini: { width: 248, height: 28, samples: 34, amp: 13, barCount: 42, barW: 1.8, minH: 2.2 },
    ribbon: { width: 224, height: 34, samples: 40, amp: 16, barCount: 43, barW: 1.8, minH: 2.2 },
};

function presetFor(opts: SilkWaveOptions): VariantPreset {
    if (opts.variant) return PRESETS[opts.variant];
    return opts.mini ? PRESETS.mini : PRESETS.full;
}

export type SilkWaveBar = {
    x: number;
    y: number;
    w: number;
    h: number;
    op: number;
};

export type SilkWaveGeometry = {
    width: number;
    height: number;
    mid: number;
    amp: number;
    playheadX: number;
    topPath: string;
    botPath: string;
    areaPath: string;
    bars: SilkWaveBar[];
};

const clamp01 = (v: number) => (Number.isFinite(v) ? Math.min(1, Math.max(0, v)) : 0);

export const playheadFor = (frac: number, width: number) => +(clamp01(frac) * width).toFixed(2);

function smoothstep(edge0: number, edge1: number, x: number): number {
    const t = clamp01((x - edge0) / (edge1 - edge0));
    return t * t * (3 - 2 * t);
}

/**
 * Maps observed K-weighted dBFS buckets (1..=255 => -80..0 dB) onto the track's own loudness range
 * (percentile-calibrated) and C1-tapers unobserved future buckets into a calm 0.16 horizon.
 */
export function resolveEnvelope(
    peaks: readonly number[],
    observed: readonly boolean[],
    playFrac: number,
    samples: number,
): number[] {
    const count = Math.max(2, Math.floor(samples));
    const frac = clamp01(playFrac);
    const len = WAVE_BUCKETS;
    const REST = 0.16;
    const MIN_SPAN = 20;
    const CONTRAST = 1.4;

    const seen: number[] = [];
    for (let i = 0; i < len; i++) {
        if (observed[i]) seen.push(Number.isFinite(peaks[i]) ? Math.max(1, peaks[i]) : 1);
    }
    seen.sort((x, y) => x - y);
    const at = (q: number) => seen[Math.round(q * (seen.length - 1))] ?? 0;
    // Recalibrate per track: the 8th..95th percentile of what was heard spans the envelope, so a limited master
    // still moves and one stray transient cannot flatten the rest. A minimum span keeps near-constant tracks calm.
    let lo = at(0.08);
    let hi = at(0.95);
    if (hi - lo < MIN_SPAN) {
        const mid = (lo + hi) / 2;
        lo = mid - MIN_SPAN / 2;
        hi = mid + MIN_SPAN / 2;
    }

    const bucketEnv = Array.from({ length: len }, (_, i) => {
        if (observed[i]) {
            const v = Number.isFinite(peaks[i]) ? Math.max(1, peaks[i]) : 1;
            // Power curve pushes mid levels down so the loud parts stand clear of the quiet ones.
            return 0.12 + 0.88 * clamp01((v - lo) / (hi - lo)) ** CONTRAST;
        }
        return -1;
    });

    const nearestObservedBehind = (from: number): number => {
        for (let d = 0; d <= 3; d++) {
            const idx = from - d;
            if (idx >= 0 && bucketEnv[idx] >= 0) return bucketEnv[idx];
        }
        return REST;
    };

    const exactPos = frac * (len - 1);
    const p0 = Math.floor(exactPos);
    const p1 = Math.min(len - 1, p0 + 1);
    const pt = exactPos - p0;
    const playLevel = nearestObservedBehind(p0) * (1 - pt) + nearestObservedBehind(p1) * pt;

    for (let i = 0; i < len; i++) {
        if (bucketEnv[i] >= 0) continue;
        const u = (i + 0.5) / len;
        if (frac <= 0 || u < frac) {
            bucketEnv[i] = REST;
        } else {
            const t = smoothstep(0, 0.09, u - frac);
            bucketEnv[i] = playLevel * (1 - t) + REST * t;
        }
    }

    return Array.from({ length: count }, (_, i) => {
        const f = (i / (count - 1)) * (len - 1);
        const i0 = Math.floor(f);
        const i1 = Math.min(len - 1, i0 + 1);
        const t = f - i0;
        return bucketEnv[i0] * (1 - t) + bucketEnv[i1] * t;
    });
}

/** Sculptural center-outward live spectrum envelope (0.16..1) used when a source reports no track duration. */
export function liveEnvelope(bars16: readonly number[], samples: number): number[] {
    const count = Math.max(2, Math.floor(samples));
    const REST = 0.16;
    if (bars16.every((v) => !v)) {
        return Array.from({ length: count }, () => REST);
    }
    const nb = bars16.length;
    const norm = (idx: number) => clamp01((bars16[Math.min(nb - 1, Math.max(0, idx))] ?? 0) / 255);
    return Array.from({ length: count }, (_, i) => {
        const u = i / (count - 1);
        const signed = u * 2 - 1;
        const dist = Math.abs(signed);
        const f = Math.max(0, Math.min(nb - 1, Math.pow(dist, 0.85) * (nb - 1) + signed * 0.45));
        const b0 = Math.floor(f);
        const b1 = Math.min(nb - 1, b0 + 1);
        const bt = f - b0;
        const level = norm(b0) * (1 - bt) + norm(b1) * bt;
        const taper = 0.34 + 0.66 * Math.cos(dist * Math.PI * 0.46);
        return REST + (1 - REST) * level * taper;
    });
}

function smoothPath(pts: [number, number][], move: boolean): string {
    let d = move
        ? `M${pts[0][0].toFixed(1)},${pts[0][1].toFixed(1)}`
        : `L${pts[0][0].toFixed(1)},${pts[0][1].toFixed(1)}`;
    for (let i = 0; i < pts.length - 1; i++) {
        const [x0, y0] = pts[i];
        const [x1, y1] = pts[i + 1];
        const mx = ((x0 + x1) / 2).toFixed(1);
        const my = ((y0 + y1) / 2).toFixed(1);
        d += ` Q${x0.toFixed(1)},${y0.toFixed(1)} ${mx},${my}`;
    }
    const last = pts[pts.length - 1];
    return `${d} T${last[0].toFixed(1)},${last[1].toFixed(1)}`;
}

export function silkWaveFromEnvelope(env: readonly number[], frac = 0, opts: SilkWaveOptions = {}): SilkWaveGeometry {
    const preset = presetFor(opts);
    const width = opts.width ?? preset.width;
    const height = opts.height ?? preset.height;
    const samples = Math.max(2, env.length);
    const mid = height / 2;
    const amp = preset.amp;
    const barCount = preset.barCount;
    const barW = preset.barW;
    const minH = preset.minH;

    const ptsTop: [number, number][] = env.map((v, i) => [(i / (samples - 1)) * width, mid - v * amp]);
    const ptsBot: [number, number][] = env.map((v, i) => [(i / (samples - 1)) * width, mid + v * amp]);

    const topPath = smoothPath(ptsTop, true);
    const botPath = smoothPath(ptsBot, true);
    const areaPath = `${topPath} ${smoothPath([...ptsBot].reverse(), false)} Z`;
    const playheadX = playheadFor(frac, width);

    const step = width / barCount;
    const bars: SilkWaveBar[] = Array.from({ length: barCount }, (_, i) => {
        const u = (i + 0.5) / barCount;
        const f = u * (samples - 1);
        const i0 = Math.floor(f);
        const i1 = Math.min(samples - 1, i0 + 1);
        const t = f - i0;
        const envVal = env[i0] * (1 - t) + env[i1] * t;

        const maxH = envVal * amp * 2;
        const bh = Math.min(maxH, Math.max(minH, +(maxH * 0.86).toFixed(1)));
        const clampedH = Math.max(minH, +bh.toFixed(1));
        const x = +(i * step + (step - barW) / 2).toFixed(2);
        const y = +(mid - clampedH / 2).toFixed(2);
        const op = +(0.76 + 0.24 * envVal).toFixed(2);
        return { x, y, w: barW, h: clampedH, op };
    });

    return { width, height, mid, amp, playheadX, topPath, botPath, areaPath, bars };
}

export type SilkWaveBarBucket = {
    d: string;
    op: number;
    w: number;
};

const BAR_TIERS = [0.8, 0.88, 0.96] as const;

/** Groups equal-width pill bars into three opacity-tiered SVG stroke paths (3 DOM nodes instead of 78 rects). */
export function barPathBuckets(bars: readonly SilkWaveBar[]): SilkWaveBarBucket[] {
    if (bars.length === 0) return [];
    const w = bars[0].w;
    const r = w / 2;
    const parts: string[][] = [[], [], []];
    for (const b of bars) {
        const tier = b.op < 0.84 ? 0 : b.op < 0.92 ? 1 : 2;
        const cx = (b.x + r).toFixed(2);
        const y1 = (b.y + r).toFixed(2);
        const y2 = Math.max(b.y + r, b.y + b.h - r).toFixed(2);
        parts[tier].push(`M${cx},${y1}V${y2}`);
    }
    const out: SilkWaveBarBucket[] = [];
    for (let i = 0; i < BAR_TIERS.length; i++) {
        if (parts[i].length > 0) out.push({ d: parts[i].join(""), op: BAR_TIERS[i], w });
    }
    return out;
}

export function silkWaveGeometry(
    peaks: readonly number[],
    observed: readonly boolean[],
    frac: number,
    opts: SilkWaveOptions = {},
): SilkWaveGeometry {
    const samples = opts.samples ?? presetFor(opts).samples;
    const env = resolveEnvelope(peaks, observed, clamp01(frac), samples);
    return silkWaveFromEnvelope(env, frac, opts);
}
