import type { Sky } from "./weather.ts";

export const TILE = 220;
export const STRENGTH = { light: 0.6, moderate: 1, heavy: 1.6 } as const;

type Rand = () => number;
type Strength = keyof typeof STRENGTH;
export type Plane = { tile: string; width: number; seconds: number; sway: number };

export function seeded(seed: number): Rand {
    return () => (seed = (seed * 16807) % 2147483647) / 2147483647;
}

const between = (r: Rand, [a, b]: [number, number]) => a + r() * (b - a);
const count = (n: number) => Math.max(1, Math.round(n));

// A hair of blur softens every edge without the halo that made flakes read as dust.
function svgUrl(w: number, body: string, blur: number): string {
    const svg =
        `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${TILE}" viewBox="0 0 ${w} ${TILE}" preserveAspectRatio="none">` +
        `<filter id="b" filterUnits="userSpaceOnUse" x="-60" y="-60" width="${w + 120}" height="${TILE + 120}"><feGaussianBlur stdDeviation="${blur}"/></filter>` +
        `<g filter="url(#b)">${body}</g></svg>`;
    return `url("data:image/svg+xml,${encodeURIComponent(svg)}")`;
}

const streaks = (r: Rand, n: number, len: [number, number], w: number) =>
    `<defs><linearGradient id="g" x2="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity="0"/><stop offset="1" stop-color="#fff"/></linearGradient></defs>` +
    Array.from({ length: count(n) }, () => {
        const l = between(r, len);
        return `<rect x="${between(r, [2, TILE - 2]).toFixed(1)}" y="${between(r, [0, TILE - l]).toFixed(1)}" width="${w}" height="${l.toFixed(1)}" rx="${w / 2}" fill="url(#g)" fill-opacity="${between(r, [0.5, 1]).toFixed(2)}"/>`;
    }).join("");

const crystal = (x: number, y: number, a: number, rot: number, branch: boolean) =>
    [0, 60, 120, 180, 240, 300]
        .map((d) => {
            const t = ((d + rot) * Math.PI) / 180;
            const p = (k: number, off = 0) =>
                `${(x + k * a * Math.cos(t + off)).toFixed(1)} ${(y + k * a * Math.sin(t + off)).toFixed(1)}`;
            return (
                `M${x.toFixed(1)} ${y.toFixed(1)}L${p(1)}` +
                (branch ? `M${p(0.55)}L${p(0.85, 0.42)}M${p(0.55)}L${p(0.85, -0.42)}` : "")
            );
        })
        .join("");

const flakes = (r: Rand, n: number, size: [number, number], branch = false) =>
    `<g stroke="#fff" stroke-linecap="round" fill="none">` +
    Array.from({ length: count(n) }, () => {
        const a = between(r, size);
        const x = between(r, [a + 1, TILE - a - 1]);
        const y = between(r, [a + 1, TILE - a - 1]);
        return `<path d="${crystal(x, y, a, between(r, [0, 60]), branch)}" stroke-width="${branch ? 1.1 : 0.9}" stroke-opacity="${between(r, [0.75, 1]).toFixed(2)}"/>`;
    }).join("") +
    `</g>`;

const specks = (r: Rand, n: number, size: [number, number]) =>
    Array.from({ length: count(n) }, () => {
        const a = between(r, size);
        return `<circle cx="${between(r, [a, TILE - a]).toFixed(1)}" cy="${between(r, [a, TILE - a]).toFixed(1)}" r="${a.toFixed(1)}" fill="#fff" fill-opacity="${between(r, [0.6, 1]).toFixed(2)}"/>`;
    }).join("");

// Each bank is drawn three times, a tile apart, so the sideways drift never shows a seam.
const banks = (r: Rand, n: number) =>
    `<defs><radialGradient id="h"><stop offset="0" stop-color="#fff" stop-opacity=".9"/><stop offset=".45" stop-color="#fff" stop-opacity=".45"/><stop offset=".75" stop-color="#fff" stop-opacity=".12"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></radialGradient></defs>` +
    Array.from({ length: n }, () => {
        const cx = between(r, [0, 2 * TILE]);
        const e = `cy="${between(r, [70, TILE - 50]).toFixed(0)}" rx="${between(r, [170, 240]).toFixed(0)}" ry="${between(r, [40, 60]).toFixed(0)}" fill="url(#h)" fill-opacity="${between(r, [0.5, 1]).toFixed(2)}"`;
        return [0, -2 * TILE, 2 * TILE].map((d) => `<ellipse cx="${(cx + d).toFixed(0)}" ${e}/>`).join("");
    }).join("");

// [tile body, seconds per tile, sway px]; near planes first. Counts are per tile at moderate strength.
const PLANES: Record<NonNullable<Sky>["kind"], (r: Rand, k: number) => [string, number, number?][]> = {
    rain: (r, k) => [
        [streaks(r, 3 * k, [26, 38], 1.4), 0.55],
        [streaks(r, 5 * k, [16, 24], 1.1), 0.85],
    ],
    freezing: (r, k) => [
        [streaks(r, 3 * k, [12, 18], 1.6), 0.8],
        [streaks(r, 5 * k, [7, 11], 1.2), 1.2],
    ],
    snow: (r, k) => [
        [flakes(r, 1 * k, [6, 8], true), 9, 9],
        [flakes(r, 2.5 * k, [3.6, 4.6]), 13, 12],
        [specks(r, 4 * k, [1.1, 1.6]), 20, 16],
    ],
    fog: (r) => [
        [banks(r, 3), 70],
        [banks(r, 3), 110],
    ],
};

export function planes(kind: NonNullable<Sky>["kind"], strength: Strength): Plane[] {
    const wide = kind === "fog";
    return PLANES[kind](seeded(7), STRENGTH[strength]).map(([body, seconds, sway = 0]) => {
        const width = wide ? 2 * TILE : TILE;
        return { tile: svgUrl(width, body, wide ? 14 : 0.45), width, seconds, sway };
    });
}
