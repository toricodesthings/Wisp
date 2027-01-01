const RX = 11.5, RY = 12, EYE_X = 27, N = 36;
const UP_GAZE_CAP = 0.62;
const VIEWBOX = '-60 -38 120 62';

export const NEUTRAL = Object.freeze({
  open: 0.85, lidTilt: 0.2, lidArch: 0.86, lowerLift: 0, smile: 0,
  pupil: 1, gazeX: 0, gazeY: 0, track: 1, spark: 1, glow: 1,
  swirl: 0, blush: 0, sleep: 0, think: 0,
  browLift: 0.43, browTilt: 0, browArch: 1, browSkew: 0, headTilt: 0,
  blink: 0,
});

export type Params = { -readonly [K in keyof typeof NEUTRAL]: number };
// Per-eye and head extras a live view passes on top of Params: [left, right] blinks and gazes, and the trailing head.
export type Pose = Params & { blinks?: [number, number]; gazes?: [Pt, Pt]; headX?: number; headY?: number };
export type Param = Exclude<keyof Params, 'blink'>;
export type Mode = 'dark' | 'day';
export type Lod = 'full' | 'rest';
export type EmotionName = 'neutral' | 'happy' | 'delighted' | 'blush' | 'surprised' | 'curious' | 'thinking' | 'focused' | 'concerned' | 'confused' | 'asleep' | 'content' | 'drowsy' | 'waking' | 'puzzled';
export type Emotion = { label: string; transitional?: boolean; hold?: number; params: Partial<Params>; idle?: Partial<Params>[] };
type TintColors = { irisTop: string; irisMid: string; irisBottom: string; irisGlow: string; pupil: string; lidShade: string; line: string; glow: string; glowOpacity: number };
type Pt = [number, number];

export const RANGES: Record<Param, [number, number]> = {
  open: [0, 1], lidTilt: [-1.5, 1.5], lidArch: [-1, 2], lowerLift: [0, 1], smile: [-1, 1],
  pupil: [0.6, 1.4], gazeX: [-1, 1], gazeY: [-1, 1], track: [0, 1], spark: [0, 1.4], glow: [0, 1.5],
  swirl: [0, 1], blush: [0, 1], sleep: [0, 1], think: [0, 1],
  browLift: [-1, 1.5], browTilt: [-1.5, 1.5], browArch: [-1, 2], browSkew: [-1, 1], headTilt: [-12, 12],
};

export const EMOTIONS: Record<EmotionName, Emotion> = {
  neutral: { label: 'Neutral', params: {} },
  happy: { label: 'Happy', params: { open: 0, smile: 1, lidTilt: 0, lowerLift: 0.7, browLift: 0.85, browArch: 1.35, glow: 0.9, track: 0.5 } },
  delighted: { label: 'Delighted', params: { open: 0.86, smile: 0.5, lowerLift: 0.42, pupil: 1.2, spark: 1.3, glow: 1.12, browLift: 0.85, browArch: 1.3, headTilt: 3 } },
  blush: { label: 'Blush', params: { open: 0.66, smile: 0.75, lowerLift: 0.3, pupil: 1.08, spark: 1.15, blush: 1, browLift: 0.6, browTilt: 0.5, gazeX: -0.32, gazeY: 0.42, track: 0.15, headTilt: -4 } },
  surprised: { label: 'Surprised', params: { open: 1, lidArch: 1.1, lidTilt: 0.1, pupil: 0.94, spark: 1.25, glow: 1.15, browLift: 1.45, browArch: 1.6, track: 0 } },
  curious: { label: 'Curious', params: { open: 0.94, lidTilt: 0.3, pupil: 1.16, spark: 1.15, browLift: 0.62, browArch: 1.2, browSkew: -0.45, headTilt: 8, track: 1 } },
  thinking: { label: 'Thinking', params: { open: 0.72, lowerLift: 0.15, pupil: 0.94, gazeX: 0.55, gazeY: -0.62, track: 0, browLift: 0.5, browArch: 1.15, browSkew: 0.95, think: 1, headTilt: -3 },
    idle: [{ gazeX: 0.2, gazeY: -0.5, browSkew: 0.65, browLift: 0.62, headTilt: -1.5 }, { gazeX: 0.55, gazeY: -0.62, browSkew: 0.95, browLift: 0.5, headTilt: -3 }] },
  focused: { label: 'Focused', params: { open: 0.64, lidArch: 0.55, lowerLift: 0.2, pupil: 0.94, spark: 1.05, glow: 0.88, browLift: 0.1, browArch: 0.5, gazeY: 0.6, track: 0.2 } },
  concerned: { label: 'Concerned', params: { open: 0.8, lidTilt: -0.15, pupil: 1.08, glow: 0.9, browLift: 0.62, browTilt: 1, browArch: 0.65, gazeY: 0.15, track: 0.6, headTilt: -3 } },
  confused: { label: 'Confused', params: { open: 0.95, swirl: 1, spark: 0, glow: 0.6, browLift: 0.6, browTilt: 0.35, browSkew: -0.7, headTilt: 7, track: 0 } },
  asleep: { label: 'Asleep', params: { open: 0, smile: -0.45, lidTilt: -0.1, browLift: 0.05, browTilt: 0.15, browArch: 0.7, glow: 0.55, sleep: 1, gazeY: 0.35, track: 0, headTilt: 2.5 } },
  content: { label: 'Content', transitional: true, hold: 160, params: { open: 0.62, smile: 1, lidArch: 0.95, lidTilt: -0.05, lowerLift: 0.72, pupil: 1.06, spark: 1.2, glow: 1.05, browLift: 0.7, browArch: 1.3, browTilt: 0.15, track: 0.8 } },
  drowsy: { label: 'Drowsy', transitional: true, hold: 900, params: { open: 0.36, lidTilt: -0.12, lidArch: 0.6, browLift: 0.18, browTilt: 0.18, glow: 0.8, gazeY: 0.2, track: 0.3 } },
  waking: { label: 'Waking', transitional: true, hold: 480, params: { open: 0.95, browLift: 0.8, pupil: 1.12, spark: 1.15, track: 0 } },
  puzzled: { label: 'Puzzled', transitional: true, hold: 380, params: { open: 0.9, pupil: 0.92, browSkew: -0.5, browTilt: 0.2, headTilt: 4, track: 0.5 } },
};

const STOPOVERS: [EmotionName, (from: EmotionName) => boolean, EmotionName][] = [
  ['asleep', (from) => from !== 'drowsy' && from !== 'asleep', 'drowsy'],
  ['confused', (from) => from !== 'puzzled' && from !== 'confused', 'puzzled'],
  ['happy', (from) => from !== 'content' && from !== 'happy', 'content'],
];

export function route(from: EmotionName, to: EmotionName): EmotionName[] {
  const stops: EmotionName[] = [];
  if (from === 'asleep' && to !== 'asleep') stops.push('waking');
  const via = STOPOVERS.find(([target, applies]) => to === target && applies(from));
  if (via) stops.push(via[2]);
  if (stops[stops.length - 1] !== to) stops.push(to);
  return stops;
}

export const LAYERS = ['glow', 'blush', 'iris', 'pupil', 'lidShade', 'lash', 'catchlights', 'brow', 'ambient'] as const;
export type Layer = (typeof LAYERS)[number];

export const MODES = {
  dark: { ink: '#fbeedd', inkOpacity: 0.72, catch: '#fffdf9' },
  day: { ink: '#3a2820', inkOpacity: 0.8, catch: '#fffdf9' },
};

export const TINTS = {
  lantern: {
    label: 'Lantern',
    dark: { irisTop: '#6a3a2c', irisMid: '#cf8a4f', irisBottom: '#ffe6b4', irisGlow: '#fff6e0', pupil: '#3a1c1c', lidShade: '#2a1210', line: '#ffd29a', glow: '#ffc98a', glowOpacity: 0.55 },
    day: { irisTop: '#3a2018', irisMid: '#8a4f2c', irisBottom: '#e3a96e', irisGlow: '#ffe3b8', pupil: '#1e0f0e', lidShade: '#120806', line: '#3a2820', glow: '#f0b26c', glowOpacity: 0.2 },
  },
  moonlight: {
    label: 'Moonlight',
    dark: { irisTop: '#2c3766', irisMid: '#6c86c8', irisBottom: '#e2ebff', irisGlow: '#f6f9ff', pupil: '#141a38', lidShade: '#0c1024', line: '#d2ddff', glow: '#b9ccff', glowOpacity: 0.5 },
    day: { irisTop: '#1a2140', irisMid: '#3f548a', irisBottom: '#a6badf', irisGlow: '#e3ebff', pupil: '#0b0e1e', lidShade: '#06070f', line: '#1f2747', glow: '#9fb6ee', glowOpacity: 0.2 },
  },
  ember: {
    label: 'Ember',
    dark: { irisTop: '#5e2834', irisMid: '#cc6c74', irisBottom: '#ffdcd3', irisGlow: '#fff4f1', pupil: '#2e1018', lidShade: '#1e080c', line: '#ffc2b8', glow: '#ffb1a1', glowOpacity: 0.5 },
    day: { irisTop: '#34121a', irisMid: '#8e3a44', irisBottom: '#e6a39c', irisGlow: '#ffdcd6', pupil: '#1a070c', lidShade: '#0c0406', line: '#3e1a22', glow: '#ee9a8c', glowOpacity: 0.2 },
  },
  grove: {
    label: 'Grove',
    dark: { irisTop: '#1d4438', irisMid: '#5aa684', irisBottom: '#dbf8e6', irisGlow: '#f4fff8', pupil: '#0c2219', lidShade: '#06120d', line: '#bfeed4', glow: '#a8f0c8', glowOpacity: 0.45 },
    day: { irisTop: '#10261f', irisMid: '#2f6a52', irisBottom: '#9cd4b4', irisGlow: '#dcf5e6', pupil: '#06110c', lidShade: '#030806', line: '#14302a', glow: '#8fd6ae', glowOpacity: 0.2 },
  },
  frost: {
    label: 'Frost',
    dark: { irisTop: '#4f6d88', irisMid: '#a6c6dc', irisBottom: '#f4fbff', irisGlow: '#ffffff', pupil: '#22384c', lidShade: '#14202c', line: '#e4f3ff', glow: '#d6eeff', glowOpacity: 0.5 },
    day: { irisTop: '#22384a', irisMid: '#5a7f99', irisBottom: '#bcd6e6', irisGlow: '#eef7fd', pupil: '#0f1c27', lidShade: '#081018', line: '#22384a', glow: '#a9cfe8', glowOpacity: 0.2 },
  },
  mist: {
    label: 'Mist',
    dark: { irisTop: '#4c5578', irisMid: '#a9add2', irisBottom: '#f7f2eb', irisGlow: '#fffaf2', pupil: '#2c3150', lidShade: '#191c30', line: '#ece6f4', glow: '#e6e0f2', glowOpacity: 0.4 },
    day: { irisTop: '#30364f', irisMid: '#6c7396', irisBottom: '#dcd3c8', irisGlow: '#f6f1ea', pupil: '#1b1f33', lidShade: '#0e1020', line: '#30364f', glow: '#cfc8dc', glowOpacity: 0.2 },
  },
  wisteria: {
    label: 'Wisteria',
    dark: { irisTop: '#46326a', irisMid: '#9a80d0', irisBottom: '#f1e8ff', irisGlow: '#fbf8ff', pupil: '#21153a', lidShade: '#150d26', line: '#e2d4ff', glow: '#cdb6ff', glowOpacity: 0.5 },
    day: { irisTop: '#2a1c40', irisMid: '#68519a', irisBottom: '#c3b0e6', irisGlow: '#efe8fb', pupil: '#140c22', lidShade: '#0b0614', line: '#2a1c40', glow: '#b9a2ec', glowOpacity: 0.2 },
  },
  sakura: {
    label: 'Sakura',
    dark: { irisTop: '#6a3448', irisMid: '#e095ad', irisBottom: '#ffeef3', irisGlow: '#fffafb', pupil: '#341522', lidShade: '#220c16', line: '#ffd3e0', glow: '#ffc4d6', glowOpacity: 0.5 },
    day: { irisTop: '#3e1a28', irisMid: '#a4566f', irisBottom: '#efb9c8', irisGlow: '#fde9ef', pupil: '#1c0a12', lidShade: '#10050a', line: '#3e1a28', glow: '#f2a9bf', glowOpacity: 0.2 },
  },
  tide: {
    label: 'Tide',
    dark: { irisTop: '#16424a', irisMid: '#4fb0b8', irisBottom: '#ddfbfb', irisGlow: '#f6ffff', pupil: '#0b2428', lidShade: '#061518', line: '#c4f2f2', glow: '#9eeef0', glowOpacity: 0.45 },
    day: { irisTop: '#0e2c31', irisMid: '#2f7a82', irisBottom: '#9fd8dc', irisGlow: '#e2f7f8', pupil: '#061518', lidShade: '#030b0d', line: '#0e2c31', glow: '#8cd6da', glowOpacity: 0.2 },
  },
  honey: {
    label: 'Honey',
    dark: { irisTop: '#5c4114', irisMid: '#e0aa3e', irisBottom: '#fff3c8', irisGlow: '#fffbea', pupil: '#2a1c06', lidShade: '#1a1104', line: '#ffe4a0', glow: '#ffd982', glowOpacity: 0.5 },
    day: { irisTop: '#3a2a0c', irisMid: '#9a6f1e', irisBottom: '#e8c77a', irisGlow: '#fff3d6', pupil: '#1a1204', lidShade: '#0e0a02', line: '#3a2a0c', glow: '#f0c46a', glowOpacity: 0.2 },
  },
} satisfies Record<string, { label: string; dark: TintColors; day: TintColors }>;

export type TintName = keyof typeof TINTS;
export type RenderOptions = { mode?: Mode; tint?: TintName; lod?: Lod; id?: string; only?: Layer | null; ambient?: 'still' | 'none' };

const clamp = (x: number, a: number, b: number) => Math.min(b, Math.max(a, x));
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const ss = (e0: number, e1: number, x: number) => { const t = clamp((x - e0) / (e1 - e0), 0, 1); return t * t * (3 - 2 * t); };
const f = (n: number) => Math.round(n * 100) / 100;
const rgb = (c: string) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16));
const mix = (a: string, b: string, t: number) => '#' + rgb(a).map((v, i) => Math.round(lerp(v, rgb(b)[i], t)).toString(16).padStart(2, '0')).join('');
const pt = (q: Pt) => `${f(q[0])} ${f(q[1])}`;

function smooth(pts: Pt[], closed: boolean) {
  const n = pts.length, at = (i: number) => pts[closed ? (i + n) % n : clamp(i, 0, n - 1)];
  let d = `M${pt(pts[0])}`;
  for (let i = 0; i < (closed ? n : n - 1); i++) {
    const p0 = at(i - 1), p1 = at(i), p2 = at(i + 1), p3 = at(i + 2);
    d += `C${f(p1[0] + (p2[0] - p0[0]) / 6)} ${f(p1[1] + (p2[1] - p0[1]) / 6)} ${f(p2[0] - (p3[0] - p1[0]) / 6)} ${f(p2[1] - (p3[1] - p1[1]) / 6)} ${pt(p2)}`;
  }
  return closed ? d + 'Z' : d;
}

function normalsUp(pts: Pt[]): Pt[] {
  return pts.map((_, i) => {
    const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)];
    let nx = b[1] - a[1], ny = a[0] - b[0];
    const len = Math.hypot(nx, ny) || 1;
    if (ny > 0) { nx = -nx; ny = -ny; }
    return [nx / len, ny / len];
  });
}

function ribbon(line: Pt[], hi: number[], lo: number[]) {
  const nrm = normalsUp(line), a: Pt[] = [], b: Pt[] = [];
  line.forEach((q, i) => {
    a.push([q[0] - nrm[i][0] * lo[i], q[1] - nrm[i][1] * lo[i]]);
    b.push([q[0] + nrm[i][0] * hi[i], q[1] + nrm[i][1] * hi[i]]);
  });
  return { d: smooth(a.concat(b.slice().reverse()), true), upper: b, lower: a, nrm };
}

const us = Array.from({ length: N }, (_, i) => -Math.cos(Math.PI * i / (N - 1)));
const hTop = us.map((u) => RY * Math.pow(1 - Math.pow(Math.abs(u), 1.85), 1 / 1.85));
const hBot = us.map((u) => RY * Math.pow(1 - Math.pow(Math.abs(u), 1.75), 1 / 1.75));
const ALMOND = 0.9;

type Eye = { cx: number; open: number; top: Pt[]; bot: Pt[]; aperture: string };

export function eyeShape(p: Params, side: number): Eye {
  const cx = side * EYE_X;
  const open = clamp(p.open * (1 - p.blink), 0, 1);
  const yC = lerp(lerp(0.35 * RY, -0.25 * RY, p.smile), -RY - 1.5, open);
  const arch = lerp(lerp(-0.18 * RY, 0.62 * RY, p.smile), 0.72 * RY * p.lidArch, open);
  const yL = lerp(RY + 3, 0.2 * RY, clamp(p.lowerLift + 0.18 * p.blink, 0, 1));
  const meet = ss(0, 0.4, open);
  const top: Pt[] = [], bot: Pt[] = [];
  us.forEach((u, i) => {
    const lid = clamp(yC + arch * u * u - p.lidTilt * 0.17 * RY * u, -hTop[i], hBot[i]);
    const b = lerp(lid, Math.min(yL + 0.4 * RY * u * u, hBot[i]), meet);
    const x = cx + side * u * RX, lift = -ALMOND * u;
    top.push([x, Math.min(lid, b) + lift]);
    bot.push([x, b + lift]);
  });
  return { cx, open, top, bot, aperture: smooth(top.concat(bot.slice(1, -1).reverse()), true) };
}

function lashShape(e: Eye, side: number, weight: number) {
  const idx = us.map((_, i) => i).filter((i) => Math.abs(us[i]) <= 0.97);
  const line = idx.map((i) => e.top[i]);
  const hood = ss(0.15, 0.7, e.open) * (1 - 0.7 * ss(0.86, 1, e.open));
  const hi = idx.map((i) => { const t = (us[i] + 1) / 2; return weight * (0.55 + 1.45 * Math.pow(t, 1.4) * Math.sqrt(1 - t) / 0.345); });
  const lo = idx.map((i) => 2.3 * hood * Math.pow(Math.sin(Math.PI * (us[i] + 1) / 2), 1.1));
  const end = line[line.length - 1];
  const hEnd = hi[hi.length - 1];
  for (const s of [0.6, 1.2, 1.8, 2.4]) {
    line.push([end[0] + side * s, end[1] - 0.3 * s - 0.14 * s * s]);
    hi.push(hEnd * Math.pow(1 - s / 2.4, 0.9) + 0.04 * weight);
    lo.push(0);
  }
  const r = ribbon(line, hi, lo);
  let tufts = '';
  for (const [at, len] of [[0.6, 1.4], [0.78, 2], [0.92, 2.6]]) {
    const j = idx.reduce((best, i, k) => (Math.abs(us[i] - at) < Math.abs(us[idx[best]] - at) ? k : best), 0);
    const q = r.upper[j], n = r.nrm[j], a = r.upper[j - 1], b = r.upper[j + 1];
    const tg = [r.upper[j + 1][0] - r.upper[j - 1][0], r.upper[j + 1][1] - r.upper[j - 1][1]];
    const tl = Math.hypot(tg[0], tg[1]), dir = [tg[0] / tl + n[0] * 0.5, tg[1] / tl + n[1] * 0.5], dl = Math.hypot(dir[0], dir[1]);
    const tip: Pt = [q[0] + (dir[0] / dl) * len * weight, q[1] + (dir[1] / dl) * len * weight];
    tufts += `M${pt([a[0] - n[0] * 0.4, a[1] - n[1] * 0.4])}Q${pt([lerp(a[0], tip[0], 0.55) + n[0] * 0.6, lerp(a[1], tip[1], 0.55) + n[1] * 0.6])} ${pt(tip)}Q${pt([lerp(b[0], tip[0], 0.5) + n[0] * 0.3, lerp(b[1], tip[1], 0.5) + n[1] * 0.3])} ${pt([b[0] - n[0] * 0.4, b[1] - n[1] * 0.4])}Z`;
  }
  const rimW = r.upper.map((_, k, a) => { const t = k / (a.length - 1); return Math.pow(Math.sin(Math.PI * t), 0.6) * (0.08 + 0.92 * ss(0.02, 0.62, t)); });
  return { d: r.d, tufts, rim: (w: number) => ribbon(r.upper, rimW.map((v) => v * w), rimW.map(() => 0)).d, edge: r.lower.slice(0, idx.length) };
}

function cradlePath(e: Eye) {
  const bi = us.map((_, i) => i).filter((i) => us[i] >= -0.2 && us[i] <= 0.96);
  const line = bi.map((i): Pt => [e.bot[i][0], e.bot[i][1] + 0.8]);
  const lo = bi.map((i) => 0.6 * Math.pow(Math.sin(Math.PI * Math.pow((us[i] + 0.2) / 1.16, 1.6)), 1.2));
  return ribbon(line, lo.map(() => 0), lo).d;
}

function fibres(cx: number) {
  let d = '';
  for (let k = 0; k < 9; k++) {
    const a = Math.PI * (0.16 + 0.68 * k / 8), r0 = 4.6 + (k % 2) * 0.6, r1 = 8.6 + (k % 3) * 0.9;
    d += `M${f(cx + r0 * Math.cos(a))} ${f(-0.8 + r0 * Math.sin(a))}L${f(cx + r1 * Math.cos(a))} ${f(-0.8 + r1 * Math.sin(a))}`;
  }
  return d;
}

function browPath(p: Params, side: number, weight: number) {
  const cx = side * EYE_X, line: Pt[] = [], w: number[] = [];
  const by = -RY - 5.8 - p.browLift * 3.5 + p.blink * 1.1 - side * p.browSkew * 2.4;
  const arch = p.browArch * (1 + 0.4 * side * p.browSkew);
  const tilt = p.browTilt - 0.35 * Math.max(0, -side * p.browSkew);
  for (let i = 0; i < 16; i++) {
    const u = i / 15;
    line.push([cx + side * lerp(-6, 8, u), by - arch * 1.4 * Math.sin(Math.PI * u) - tilt * (2.2 * (1 - u) - 0.8 * u)]);
    w.push(weight * (0.1 + 0.8 * Math.pow(Math.sin(Math.PI * Math.pow(u, 0.8)), 0.9)));
  }
  return ribbon(line, w, w).d;
}

function swirlPath(cx: number, side: number) {
  const pts: Pt[] = [];
  for (let i = 0; i <= 48; i++) {
    const t = i / 48, a = t * 2.6 * 2 * Math.PI, r = 8.6 * t;
    pts.push([cx + side * r * Math.cos(a), 0.6 + r * Math.sin(a)]);
  }
  return smooth(pts, false);
}

const Z_FROM = [41, -15], Z_TO = [52, -31], Z_SIZE = 5.5, Z_PERIOD = 4.2;
const Z_POSES = [0.15, 0.5, 0.85];
const DOTS = [[40.5, -21, 0.9], [45, -26.5, 1.25], [50.5, -32, 1.65]];
const zAt = (t: number) => [lerp(Z_FROM[0], Z_TO[0], t), lerp(Z_FROM[1], Z_TO[1], t), Z_SIZE * (0.55 + 0.6 * t)];
const pct = (n: number) => f(n * 100) + '%';

function zGlyph(x: number, y: number, s: number, ink: string, w: number) {
  const h = s / 2;
  return `<path d="M${f(x - h)} ${f(y - h)}H${f(x + h)}L${f(x - h)} ${f(y + h)}H${f(x + h)}" fill="none" stroke="${ink}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`;
}

function ambientInk(o: { mode: Mode; tint: TintName }) {
  const c: TintColors = TINTS[o.tint][o.mode];
  return o.mode === 'dark' ? c.line : mix(c.irisTop, c.pupil, 0.55);
}

const ambientOpacity = (p: Params) => ({ z: ss(0.35, 1, p.sleep), dots: ss(0.3, 1, p.think) });

// The live z's and dots: one HTML wrapper per glyph, so the loops animate only transform and opacity on the compositor.
export function ambient(params: Partial<Params>, opts?: RenderOptions) {
  const p: Params = Object.assign({}, NEUTRAL, params);
  const o = Object.assign({ mode: 'dark' as Mode, tint: 'lantern' as TintName, lod: 'full' as Lod }, opts);
  const ink = ambientInk(o), rest = o.lod === 'rest', svg = (inner: string) => `<svg viewBox="${VIEWBOX}" overflow="visible" aria-hidden="true">${inner}</svg>`;
  let html = '';
  if (p.sleep > 0.01) {
    html += '<div data-amb="z">' + Z_POSES.map((t, i) => `<div class="wisp-z" style="--t:${t};animation-delay:${f(-i * Z_PERIOD / 3)}s">${svg(zGlyph(Z_FROM[0], Z_FROM[1], Z_SIZE * (rest ? 1.35 : 1), ink, rest ? 1.5 : 0.95))}</div>`).join('') + '</div>';
  }
  if (p.think > 0.01) {
    html += '<div data-amb="dots">' + DOTS.map(([x, y, r], i) => `<div class="wisp-dot" style="animation-delay:${f(i * 0.3)}s">${svg(`<circle cx="${x}" cy="${y}" r="${f(r * (rest ? 1.25 : 1))}" fill="${ink}"/>`)}</div>`).join('') + '</div>';
  }
  return { html, opacity: ambientOpacity(p) };
}

const zOrigin = `${pct((Z_FROM[0] + 60) / 120)} ${pct((Z_FROM[1] + 38) / 62)}`;
const zTravel = `${pct((Z_TO[0] - Z_FROM[0]) / 120)}, ${pct((Z_TO[1] - Z_FROM[1]) / 62)}`;
const zPose = `transform: translate(calc(var(--t) * ${pct((Z_TO[0] - Z_FROM[0]) / 120)}), calc(var(--t) * ${pct((Z_TO[1] - Z_FROM[1]) / 62)})) scale(calc(0.55 + var(--t) * 0.6)); opacity: 0.8;`;
export const STYLE = '.wisp{position:relative;aspect-ratio:120/62}'
  + '.wisp-svg,.wisp-ambient,.wisp-ambient>div,.wisp-ambient>div>div{position:absolute;inset:0}'
  + '.wisp-svg>svg,.wisp-ambient svg{display:block;width:100%;height:100%}'
  + '.wisp-ambient{pointer-events:none}'
  + `.wisp-z{transform-origin:${zOrigin};opacity:0;animation:wisp-z ${Z_PERIOD}s cubic-bezier(.3,.6,.4,1) infinite}`
  + `@keyframes wisp-z{0%{opacity:0;transform:translate(0,0) scale(.55)}18%{opacity:1}72%{opacity:.85}100%{opacity:0;transform:translate(${zTravel}) scale(1.15)}}`
  + '.wisp-dot{opacity:.25;animation:wisp-dot 1.8s ease-in-out infinite}'
  + '@keyframes wisp-dot{0%,100%{opacity:.25}30%{opacity:1}}'
  + `@media (prefers-reduced-motion:reduce){.wisp-z{animation:none;${zPose}}.wisp-dot{animation:none;opacity:.75}}`
  + `:root:is([data-motion=reduced],[data-calm=true]) .wisp-z,.wisp[data-dozed=true] .wisp-z{animation:none;${zPose}}:root:is([data-motion=reduced],[data-calm=true]) .wisp-dot{animation:none;opacity:.75}`;

type Paint = {
  p: Params;
  c: TintColors;
  id: string;
  rest: boolean;
  dark: boolean;
  catchInk: string;
  lashInk: string;
  pupilInk: string;
  shadeInk: string;
  blush: number;
  blushInk: string;
  blushCore: string;
  glowInk: string;
  show: (layer: Layer) => boolean;
  mvH: (fx: number, fy: number) => string;
};

type EyeSide = { e: Eye; side: number; name: 'left' | 'right'; lash: ReturnType<typeof lashShape>; mvE: (fx: number, fy: number) => string };

function paint(p: Pose, o: { mode: Mode; tint: TintName; lod: Lod; id: string; only: Layer | null }): Paint {
  const c: TintColors = TINTS[o.tint][o.mode], dark = o.mode === 'dark';
  const blush = clamp(p.blush, 0, 1), blushInk = mix('#ff8f9e', c.glow, 0.3);
  return {
    p, c, dark, blush, blushInk,
    id: o.id,
    rest: o.lod === 'rest',
    catchInk: MODES[o.mode].catch,
    lashInk: mix(c.irisTop, c.pupil, dark ? 0.4 : 0.6),
    pupilInk: mix(c.irisTop, c.pupil, 0.72),
    shadeInk: mix(c.irisTop, c.lidShade, 0.3),
    blushCore: mix('#ff6f88', c.glow, dark ? 0.12 : 0.05),
    glowInk: blush > 0.01 ? mix(c.glow, blushInk, 0.45 * blush) : c.glow,
    show: (layer) => !o.only || o.only === layer,
    mvH: (fx, fy) => `data-head="${fx} ${fy}" transform="translate(${f((p.headX ?? p.gazeX) * fx)} ${f((p.headY ?? p.gazeY) * fy)})"`,
  };
}

function gradientDefs({ c, id, blush }: Paint) {
  const litInk = mix(c.irisMid, c.irisBottom, 0.3);
  return `<linearGradient id="${id}-iris" x1="0" y1="0" x2="0" y2="1"><stop offset=".25" stop-color="${mix(c.irisTop, c.irisMid, 0.26)}"/><stop offset=".6" stop-color="${mix(c.irisTop, c.irisMid, 0.4)}"/></linearGradient>`
    + `<linearGradient id="${id}-lit" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${litInk}" stop-opacity="0"/><stop offset=".2" stop-color="${litInk}"/><stop offset="1" stop-color="${mix(litInk, c.irisBottom, 0.35)}"/></linearGradient>`
    + `<linearGradient id="${id}-lit2" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${c.irisBottom}" stop-opacity="0"/><stop offset=".3" stop-color="${c.irisBottom}"/></linearGradient>`
    + (blush > 0.01 ? `<filter id="${id}-soft" x="-.5" y="-.5" width="2" height="2"><feGaussianBlur stdDeviation="1.4"/></filter>`
    + `<filter id="${id}-flush" x="-.6" y="-1" width="2.2" height="3"><feGaussianBlur stdDeviation="2.4"/></filter>` : '');
}

// A blurred ellipse drawn as gradient stops: an SVG blur makes the browser store a new bitmap for every eye movement.
const GLOW_BLUR = 5, GLOW_REACH = 3, GLOW_STOPS = 16;

function erf(x: number) {
  const t = 1 / (1 + 0.3275911 * Math.abs(x));
  const y = 1 - ((((1.061405429 * t - 1.453152027) * t + 1.421413741) * t - 0.284496736) * t + 0.254829592) * t * Math.exp(-x * x);
  return x < 0 ? -y : y;
}

function blurredAt(d: number, along: number, across: number) {
  const n = 32;
  let sum = 0;
  for (let i = 0; i < n; i++) {
    const u = (2 * i + 1) / n - 1;
    sum += Math.exp(-((d - along * u) ** 2) / 2) * erf(across * Math.sqrt((1 - u * u) / 2));
  }
  return sum * 2 * along / n / Math.sqrt(2 * Math.PI);
}

function glowStops(rx: number, ry: number, ink: string) {
  const a = rx / GLOW_BLUR, b = ry / GLOW_BLUR;
  let stops = '';
  for (let i = 0; i <= GLOW_STOPS; i++) {
    const t = i / GLOW_STOPS;
    const v = i < GLOW_STOPS ? (blurredAt(t * (a + GLOW_REACH), a, b) + blurredAt(t * (b + GLOW_REACH), b, a)) / 2 : 0;
    stops += `<stop offset="${t}" stop-color="${ink}" stop-opacity="${Math.round(v * 1000) / 1000}"/>`;
  }
  return stops;
}

function glowLayer({ p, c, id, glowInk, show }: Paint, { e, name }: EyeSide) {
  if (!show('glow')) return '';
    const g = ss(0, 0.6, e.open);
    const rx = RX * lerp(1.15, 1.5, g), ry = RY * lerp(0.75, 1.3, g), reach = GLOW_BLUR * GLOW_REACH;
    return `<radialGradient id="${id}-glow-${name}">${glowStops(rx, ry, glowInk)}</radialGradient>`
      + `<ellipse data-part="glow" cx="${e.cx}" cy="${f(lerp(0.5, 4, g) + 6)}" rx="${f((rx + reach) * 0.72)}" ry="${f((ry + reach) * 0.5)}" fill="url(#${id}-glow-${name})" opacity="${f(0.8 * c.glowOpacity * p.glow * (0.1 + 0.9 * Math.max(e.open, 0.16 * p.smile)))}"/>`;
}

function blushLayer({ id, rest, dark, blush, blushInk, blushCore, show }: Paint, { e, side }: EyeSide) {
  if (!show('blush') || blush <= 0.01) return '';
    const bx = e.cx + side * 2.2, by = RY + 1.6;
    let hatch = '';
    for (let i = 0; i < 3; i++) hatch += `M${f(bx - 2.9 + i * 2.2)} ${f(by + 1.2)}l1.2 -2.1`;
    return `<g data-part="blush" opacity="${f(blush * (dark ? 0.8 : 0.68) * (rest ? 1.15 : 1))}">`
      + `<ellipse cx="${f(bx)}" cy="${f(by - 0.4)}" rx="8.6" ry="3.8" fill="${blushInk}" opacity=".6" filter="url(#${id}-flush)"/>`
      + `<ellipse cx="${f(bx)}" cy="${f(by)}" rx="${rest ? 5.6 : 5}" ry="${rest ? 2.4 : 2.1}" fill="${blushCore}" filter="url(#${id}-soft)"/>`
      + (rest ? '' : `<path d="${hatch}" stroke="${mix(blushInk, '#fffdf9', 0.4)}" stroke-width=".55" stroke-linecap="round" opacity=".85"/>`)
      + '</g>';
}

function irisLayer({ p, id, rest, c, show }: Paint, { e, mvE }: EyeSide) {
  if (!show('iris')) return '';
  const lit = f(1 - 0.8 * p.swirl), calm = 1 - ss(0.05, 0.5, p.swirl);
  return `<g data-part="iris"><rect x="${e.cx - RX - 1}" y="${-RY - 1}" width="${2 * RX + 2}" height="${2 * RY + 2}" fill="url(#${id}-iris)"/>`
    + `<path d="M${f(e.cx - RX + 1)} 5.8Q${e.cx} -8.2 ${f(e.cx + RX - 1)} 5.8Q${e.cx} ${RY + 6} ${f(e.cx - RX + 1)} 5.8Z" fill="url(#${id}-lit)" opacity="${lit}" ${mvE(1.2, 1)}/>`
    + `<path d="M${f(e.cx - RX + 4)} 8.8Q${e.cx} 1.4 ${f(e.cx + RX - 4)} 8.8Q${e.cx} ${RY + 5} ${f(e.cx - RX + 4)} 8.8Z" fill="url(#${id}-lit2)" opacity="${lit}" ${mvE(1.5, 1)}/>`
    + (rest ? '' : `<path d="${fibres(e.cx)}" fill="none" stroke="${c.irisBottom}" stroke-width=".35" stroke-linecap="round" opacity="${f(0.22 * calm)}" ${mvE(3.8, 3.4)}/>`)
    + '</g>';
}

function pupilLayer({ p, rest, show, pupilInk }: Paint, { e, mvE }: EyeSide) {
  const calm = 1 - ss(0.05, 0.5, p.swirl);
  if (!show('pupil') || calm <= 0.01) return '';
  const ps = p.pupil * (rest ? 1.1 : 1);
  return `<ellipse data-part="pupil" cx="${e.cx}" cy="-0.8" rx="${f(3.9 * ps)}" ry="${f(4.8 * ps)}" fill="${pupilInk}"${calm < 1 ? ` opacity="${f(calm)}"` : ''} ${mvE(3.8, 3.4)}/>`;
}

function swirlLayer({ p, c, rest, show }: Paint, { e, side }: EyeSide) {
  if (!show('pupil') || p.swirl <= 0.01) return '';
    return `<path data-part="swirl" d="${swirlPath(e.cx, side)}" fill="none" stroke="${c.irisBottom}" stroke-width="${rest ? 1.5 : 1.1}" stroke-linecap="round" opacity="${f(ss(0.15, 0.7, p.swirl))}" transform="rotate(${f(side * 300 * p.swirl)} ${e.cx} 0.6)"/>`;
}

function lidShadeLayer({ rest, shadeInk, show }: Paint, { lash }: EyeSide) {
  if (!show('lidShade') || rest) return '';
  const edge = smooth(lash.edge, false);
  return `<g data-part="lid-shade" transform="translate(0 1.2)" fill="none" stroke="${shadeInk}" stroke-linecap="round">`
    + `<path d="${edge}" stroke-width="5.4" opacity=".28"/><path d="${edge}" stroke-width="3" opacity=".6"/></g>`;
}

function limbalLayer({ rest, shadeInk, show }: Paint, { e }: EyeSide) {
  if (!show('iris')) return '';
  return `<path data-part="limbal" d="${e.aperture}" fill="none" stroke="${shadeInk}" stroke-width="${rest ? 1.6 : 1.2}" opacity=".7"/>`;
}

function lashLayer({ c, rest, dark, lashInk, show }: Paint, { e, lash }: EyeSide) {
  if (!show('lash')) return '';
  return `<g data-part="lash"><path d="${lash.d}${rest ? '' : lash.tufts}" fill="${lashInk}" stroke="${lashInk}" stroke-width=".4" stroke-linejoin="round"/>`
    + (rest ? '' : `<path d="${cradlePath(e)}" fill="${dark ? c.line : lashInk}" opacity="${f((dark ? 0.35 : 0.3) * ss(0.3, 0.8, e.open))}"/>`)
    + (dark ? `<path d="${lash.rim(rest ? 1.5 : 1.2)}" fill="${c.line}" opacity="${f(lerp(0.95, 0.85, ss(0, 0.5, e.open)))}"/>` : '')
    + '</g>';
}

function catchlightLayer({ p, id, rest, catchInk, show }: Paint, { e, name, mvE }: EyeSide) {
  if (!show('catchlights') || p.spark <= 0.01) return '';
    const s = p.spark * (rest ? 1.1 : 1), mx = e.cx - 3.4, my = -4.4;
    const op = ss(0.2, 0.7, s) * ss(0.35, 0.7, e.open);
    return `<g data-part="catchlights" fill="${catchInk}" opacity="${f(op)}" clip-path="url(#${id}-cl-${name})"><g ${mvE(0.5, 0.4)}>`
      + `<ellipse cx="${f(mx)}" cy="${f(my)}" rx="${f(3.4 * s)}" ry="${f(2.7 * s)}" transform="rotate(-20 ${f(mx)} ${f(my)})"/>`
      + `<circle cx="${f(e.cx + 3.6)}" cy="4.6" r="${f((rest ? 1.35 : 1.2) * s)}" opacity=".85"/>`
      + (rest ? '' : `<circle cx="${f(e.cx - 2.4)}" cy="8.6" r="${f(0.5 * s)}"/>`
        + `<circle cx="${f(e.cx + 0.8)}" cy="9.8" r="${f(0.38 * s)}"/>`)
      + '</g></g>';
}

function eyeMarkup(ink: Paint, eye: EyeSide) {
  const inner = irisLayer(ink, eye) + pupilLayer(ink, eye) + swirlLayer(ink, eye) + lidShadeLayer(ink, eye) + limbalLayer(ink, eye);
  const clipped = inner ? `<g clip-path="url(#${ink.id}-ap-${eye.name})">${inner}</g>` : '';
  return `<g data-part="eye-${eye.name}">`
    + glowLayer(ink, eye) + blushLayer(ink, eye) + clipped + lashLayer(ink, eye) + catchlightLayer(ink, eye)
    + '</g>';
}

function stillAmbient(p: Params, o: { mode: Mode; tint: TintName }, rest: boolean) {
  const ink = ambientInk(o), a = ambientOpacity(p);
  let still = '';
  if (a.z > 0.01) still += `<g opacity="${f(a.z)}">` + Z_POSES.map((t) => { const [x, y, s] = zAt(t); return zGlyph(x, y, s * (rest ? 1.35 : 1), ink, rest ? 1.5 : 0.95); }).join('') + '</g>';
  if (a.dots > 0.01) still += `<g opacity="${f(a.dots)}" fill="${ink}">` + DOTS.map(([x, y, r]) => `<circle cx="${x}" cy="${y}" r="${f(r * (rest ? 1.25 : 1))}"/>`).join('') + '</g>';
  return still && `<g data-part="ambient">${still}</g>`;
}

// One eye's shape, lash and gaze: `blinks` and `gazes` ([left, right]) let one eye lead the other.
function eyeSide(p: Pose, side: number, rest: boolean): EyeSide {
  const at = side < 0 ? 0 : 1, name = side < 0 ? 'left' : 'right';
  const e = eyeShape(p.blinks ? { ...p, blink: p.blinks[at] } : p, side);
  const [ex, ey] = p.gazes ? p.gazes[at] : [p.gazeX, p.gazeY];
  return {
    e, side, name,
    lash: lashShape(e, side, rest ? 1.25 : 1),
    mvE: (fx, fy) => `data-gaze="${fx} ${fy}" transform="translate(${f(ex * fx)} ${f(ey * fy)})"`,
  };
}

export function render(params: Partial<Pose>, opts?: RenderOptions) {
  const p: Pose = Object.assign({}, NEUTRAL, params);
  const o = Object.assign({ mode: 'dark' as Mode, tint: 'lantern' as TintName, lod: 'full' as Lod, id: 'wisp', only: null as Layer | null, ambient: 'still' }, opts);
  const ink = paint(p, o), m = MODES[o.mode], { id, rest, show, mvH } = ink;

  let defs = gradientDefs(ink), eyes = '', brows = '';
  for (const side of [-1, 1]) {
    const eye = eyeSide(p, side, rest), { e, name, lash } = eye;
    defs += `<clipPath id="${id}-ap-${name}"><path d="${e.aperture}"/></clipPath>`
      + `<clipPath id="${id}-cl-${name}"><path d="${e.aperture}"/><path d="${lash.d}"/></clipPath>`;
    eyes += eyeMarkup(ink, eye);
    if (show('brow')) {
      brows += `<path data-part="brow-${name}" d="${browPath(p, side, rest ? 1.5 : 1)}" fill="${m.ink}" opacity="${m.inkOpacity}"/>`;
    }
  }

  const still = o.ambient === 'still' && show('ambient') ? stillAmbient(p, o, rest) : '';

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${VIEWBOX}" overflow="visible" role="img" aria-label="Wisp">`
    + `<defs>${defs}</defs>`
    + `<g data-part="face" transform="rotate(${f(p.headTilt)} 0 -4)">`
    + `<g data-part="eyes" ${mvH(1.3, 0.9)}>${eyes}</g>`
    + `<g data-part="brows" ${mvH(1.6, 1.1)}>${brows}</g></g>${still}</svg>`;
}

export function gazeFor(dx: number, dy: number): [number, number] {
  const nx = dx / 140, ny = dy / 110, k = 1 / (Math.hypot(nx, ny) + 1);
  return [nx * k, ny * k * (ny < 0 ? UP_GAZE_CAP : 1)];
}

export const ATTENTION = { settle: 2400, held: 0.35 };
export const PERK = { open: 0.06, pupil: 0.08, spark: 0.2, ms: 600 };

export type SpringName = 'snap' | 'glide' | 'pop' | 'lift' | 'ease' | 'melt' | 'dart' | 'follow';
export type Part = 'brows' | 'gaze' | 'lids' | 'eye';
export type Acting = Partial<Record<Part, [SpringName, number]>> & { wind?: { ms: number; pose: Partial<Params> }; blink?: { at: number; slow: boolean } };

// Springs as [response s, damping ratio]. SNAP and GLIDE are the Tori house springs; the rest act one emotion each.
export const SPRINGS: Record<SpringName, [number, number]> = {
  snap: [0.2, 0.88], glide: [0.32, 0.93],
  pop: [0.15, 0.7], lift: [0.26, 0.55], ease: [0.6, 0.95], melt: [0.9, 1],
  dart: [0.09, 0.72], follow: [0.42, 0.92],
};
export const PARTS: Record<Part, Param[]> = {
  brows: ['browLift', 'browTilt', 'browArch', 'browSkew', 'headTilt'],
  gaze: ['gazeX', 'gazeY', 'track'],
  lids: ['open', 'lidTilt', 'lidArch', 'lowerLift', 'smile'],
  eye: ['pupil', 'spark', 'glow', 'swirl', 'blush', 'sleep', 'think'],
};
export const ACTING: Partial<Record<EmotionName, Acting>> & { default: Required<Pick<Acting, Part>> } = {
  default: { brows: ['glide', 0], gaze: ['glide', 0], lids: ['glide', 40], eye: ['glide', 80] },
  surprised: { wind: { ms: 67, pose: { open: 0.72, browLift: 0.28 } }, lids: ['pop', 0], eye: ['pop', 0], gaze: ['pop', 0], brows: ['lift', 33] },
  delighted: { wind: { ms: 60, pose: { open: 0.74, browLift: 0.36 } }, lids: ['pop', 0], eye: ['pop', 30], gaze: ['glide', 0], brows: ['lift', 40] },
  curious: { gaze: ['glide', 0], brows: ['lift', 60], lids: ['glide', 90], eye: ['glide', 90] },
  happy: { brows: ['lift', 0], gaze: ['glide', 0], lids: ['glide', 30], eye: ['glide', 60] },
  concerned: { brows: ['ease', 0], gaze: ['ease', 150], lids: ['ease', 200], eye: ['ease', 200], blink: { at: 260, slow: true } },
  thinking: { gaze: ['pop', 0], brows: ['ease', 120], lids: ['glide', 80], eye: ['glide', 80] },
  focused: { gaze: ['glide', 0], lids: ['ease', 60], brows: ['ease', 100], eye: ['glide', 60] },
  drowsy: { lids: ['melt', 0], brows: ['melt', 120], gaze: ['melt', 60], eye: ['melt', 0] },
  asleep: { lids: ['melt', 0], brows: ['melt', 160], gaze: ['melt', 80], eye: ['melt', 120] },
};
export const BLINK = { close: 60, hold: 35, open: 155, lead: 8 };
export const SACCADE = { hold: 0.15, blinkJump: 0.6, blinkDepth: 0.7, lead: 16 };
