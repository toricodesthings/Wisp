export const WAVE_BUCKETS = 78;

export type SilkWaveOptions = {
    width?: number;
    height?: number;
    samples?: number;
    mini?: boolean;
};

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

function smoothstep(edge0: number, edge1: number, x: number): number {
    const t = clamp01((x - edge0) / (edge1 - edge0));
    return t * t * (3 - 2 * t);
}

/**
 * Maps observed track loudness buckets through the silk acoustic curve and C1-tapers
 * unobserved future buckets from the playhead's live energy into a calm 0.20 horizon.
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
    const REST = 0.2;

    let maxPeak = 0;
    for (let i = 0; i < len; i++) {
        if (observed[i]) {
            const v = Number.isFinite(peaks[i]) ? Math.max(0, peaks[i]) : 0;
            if (v > maxPeak) maxPeak = v;
        }
    }
    const denom = maxPeak > 0 ? maxPeak : 255;

    const bucketEnv = Array.from({ length: len }, (_, i) => {
        if (observed[i]) {
            const raw = clamp01((Number.isFinite(peaks[i]) ? peaks[i] : 0) / denom);
            return 0.12 + 0.88 * Math.pow(raw, 1.5);
        }
        return -1;
    });

    const playBucket = Math.min(len - 1, Math.floor(frac * len));
    let playLevel = REST;
    for (let d = 0; d <= 3; d++) {
        const idx = playBucket - d;
        if (idx >= 0 && bucketEnv[idx] >= 0) {
            playLevel = bucketEnv[idx];
            break;
        }
    }

    for (let i = 0; i < len; i++) {
        if (bucketEnv[i] >= 0) continue;
        const u = (i + 0.5) / len;
        if (frac <= 0 || u < frac) {
            bucketEnv[i] = REST;
        } else {
            const t = smoothstep(0, 0.12, u - frac);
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

export function silkWaveGeometry(
    peaks: readonly number[],
    observed: readonly boolean[],
    bars16: readonly number[],
    playing: boolean,
    frac: number,
    opts: SilkWaveOptions = {},
): SilkWaveGeometry {
    const mini = opts.mini ?? false;
    const width = opts.width ?? (mini ? 248 : 632);
    const height = opts.height ?? (mini ? 28 : 56);
    const samples = opts.samples ?? (mini ? 34 : 64);
    const mid = height / 2;
    const amp = mini ? 11.5 : 24;
    const barCount = mini ? 42 : 78;
    const barW = mini ? 1.8 : 2.6;
    const minH = mini ? 2.2 : 3.4;

    const env = resolveEnvelope(peaks, observed, frac, samples);
    const ptsTop: [number, number][] = env.map((v, i) => [(i / (samples - 1)) * width, mid - v * amp]);
    const ptsBot: [number, number][] = env.map((v, i) => [(i / (samples - 1)) * width, mid + v * amp]);

    const topPath = smoothPath(ptsTop, true);
    const botPath = smoothPath(ptsBot, true);
    const areaPath = `${topPath} ${smoothPath([...ptsBot].reverse(), false)} Z`;
    const playheadX = +(clamp01(frac) * width).toFixed(1);

    const step = width / barCount;
    const bars: SilkWaveBar[] = Array.from({ length: barCount }, (_, i) => {
        const u = (i + 0.5) / barCount;
        const f = u * (samples - 1);
        const i0 = Math.floor(f);
        const i1 = Math.min(samples - 1, i0 + 1);
        const t = f - i0;
        const envVal = env[i0] * (1 - t) + env[i1] * t;

        const baseRhythm = 0.42 + 0.34 * Math.abs(Math.sin(i * 2.17 + 0.55));
        let factor = baseRhythm;
        if (playing && bars16.length > 0) {
            const bandIdx = Math.min(bars16.length - 1, Math.floor((1 - Math.abs(u * 2 - 1)) * bars16.length));
            const liveNorm = clamp01((bars16[bandIdx] ?? 0) / 255);
            factor = Math.min(0.96, baseRhythm * 0.28 + (0.14 + liveNorm * 0.86) * 0.72);
        }

        const maxH = envVal * amp * 2;
        const bh = Math.min(maxH, Math.max(minH, +(maxH * factor).toFixed(1)));
        const clampedH = Math.max(minH, +bh.toFixed(1));
        const x = +(i * step + (step - barW) / 2).toFixed(2);
        const y = +(mid - clampedH / 2).toFixed(2);
        const op = +(0.76 + 0.24 * envVal).toFixed(2);
        return { x, y, w: barW, h: clampedH, op };
    });

    return { width, height, mid, amp, playheadX, topPath, botPath, areaPath, bars };
}
