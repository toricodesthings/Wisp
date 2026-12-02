import { computeScrubIndex } from "./finance.ts";

export type Band = 0 | 1 | 2 | 3;
export const HEAT_TOKEN = ["var(--sys-cool)", "var(--sys-mild)", "var(--sys-warm)", "var(--sys-hot)"] as const;
const HEAT_WORD = ["Cool", "Normal", "Warm", "Hot"] as const;

export const POWER_MODES = [
    { id: "efficiency", label: "Best power efficiency", detail: "Quieter and cooler" },
    { id: "balanced", label: "Balanced", detail: "Windows default" },
    { id: "performance", label: "Best performance", detail: "Faster, runs warmer" },
] as const;
export type PowerModeId = (typeof POWER_MODES)[number]["id"];

export type Drive = { letter: string; name: string; kind: "SSD" | "HDD" | null; usedGb: number; totalGb: number };
export type Processor = {
    name: string;
    load: number;
    temp: number | null;
    tmax: number | null;
    ghz: number;
    peak: number;
};
export type Cpu = Processor & { cores: number; threads: number[] };
export type Gpu = Processor & { vram: [used: number, total: number]; watts: number | null; limitPct: number | null };
export type Memory = { usedGb: number; totalGb: number; cachedGb: number; speed: number; slots: string; ddr: string };
export type Reach = { ms: number } | "reachable" | "none";
export type Net = {
    kind: "wifi" | "ethernet";
    name: string;
    band: string | null;
    signal: 1 | 2 | 3 | 4 | null;
    linkMbps: number;
    routerMs: number | null;
    internet: Reach;
    downMbps: number;
    upMbps: number;
    last: SpeedResult | null;
};
export type StoredSpeed = { down: number; up: number; ping: number; jitter: number; at: number; where: string };
export type SpeedResult = Omit<StoredSpeed, "at"> & { ago: string };
export type Wire = {
    cpu: Omit<Cpu, "peak">;
    gpu: Omit<Gpu, "peak">;
    mem: Memory;
    drives: Drive[];
    net: Omit<Net, "last">;
};
export type SystemFrame = { cpu: Cpu; gpu: Gpu; mem: Memory; drives: Drive[]; net: Net };

export function band(temp: number | null, max: number | null): Band | null {
    if (temp === null) return null;
    const [warm, hot] = max ? [max - 20, max - 5] : [70, 85];
    return temp >= hot ? 3 : temp >= warm ? 2 : temp >= 50 ? 1 : 0;
}

export const heatColor = (t: number | null, max: number | null) => {
    const b = band(t, max);
    return b === null ? "var(--ink-muted)" : HEAT_TOKEN[b];
};

export const heatWord = (t: number | null, max: number | null) => {
    const b = band(t, max);
    return b === null ? "No reading" : HEAT_WORD[b];
};

// shortcut: covers desktop Ryzen 5000/7000/9000 only, extend when a user reports another chip
const AMD_MAX: [RegExp, number][] = [
    [/(7800|7900|7950|9800|9900|9950)X3D/, 89],
    [/Ryzen [579] [79]\d{3}/, 95],
    [/Ryzen [579] 5\d{3}/, 90],
];

/** The maker's rated max: what the chip reports (Intel TjMax, NVML) wins, else AMD's published figure, else none. */
export function ratedMax(model: string, reported: number | null): number | null {
    return reported ?? AMD_MAX.find(([re]) => re.test(model))?.[1] ?? null;
}

export const isHot = (p: Processor) => band(p.temp, p.tmax) === 3;

export function agoText(ms: number): string {
    const min = Math.floor(ms / 60_000);
    if (min < 1) return "just now";
    if (min < 60) return `${min} min ago`;
    const h = Math.floor(min / 60);
    return h < 24 ? `${h} h ago` : `${Math.floor(h / 24)} d ago`;
}

export const speedResult = (s: StoredSpeed, now: number): SpeedResult => ({
    down: s.down,
    up: s.up,
    ping: s.ping,
    jitter: s.jitter,
    where: s.where,
    ago: agoText(now - s.at),
});

export function formatSize(gb: number): string {
    return gb >= 1000 ? `${(gb / 1000).toFixed(1)} TB` : `${Math.round(gb)} GB`;
}

export function driveState(d: Drive) {
    const pct = Math.round((d.usedGb / d.totalGb) * 100);
    return { pct, free: d.totalGb - d.usedGb, almostFull: (d.usedGb / d.totalGb) * 100 >= 90 };
}

export function memorySplit(m: Memory) {
    return { used: m.usedGb, cached: m.cachedGb, free: Math.max(0, +(m.totalGb - m.usedGb - m.cachedGb).toFixed(1)) };
}

export function pushSample(series: readonly number[], v: number, cap = 60): number[] {
    return [...series, v].slice(-cap);
}

export const peak = (series: readonly number[]) => Math.round(Math.max(0, ...series));

export function mbps(v: number): string {
    if (v === 0) return "0";
    if (v >= 1000) return (v / 1000).toFixed(1);
    return v >= 10 ? `${Math.round(v)}` : v.toFixed(1);
}
export const unit = (v: number) => (v >= 1000 ? "Gb/s" : "Mb/s");
export const rate = (v: number) => `${mbps(v)} ${unit(v)}`;

// Log scale: 1 Mb/s sits at 0 %, 1 Gb/s at 100 %.
export const sweep = (v: number) => Math.min(100, (Math.log10(Math.max(v, 1)) / 3) * 100);

export function ring(pct: number, size: number, stroke: number) {
    const r = (size - stroke) / 2 - 3;
    const c = size / 2;
    const arc = 2 * Math.PI * r * 0.75;
    const a = ((135 + 2.7 * pct) * Math.PI) / 180;
    return { c, r, arc, full: 2 * Math.PI * r, knob: [c + r * Math.cos(a), c + r * Math.sin(a)] as const };
}

export function reachState(net: Net): "online" | "reachable" | "offline" {
    return net.internet === "none" ? "offline" : net.internet === "reachable" ? "reachable" : "online";
}

const STEADY = [42, 18, 61, 22, 35, 12, 71, 30, 26, 9, 48, 33, 15, 40, 24, 58];

const CALM: SystemFrame = {
    cpu: { name: "AMD Ryzen 7 7800X3D", load: 34, temp: 58, tmax: 89, ghz: 4.85, peak: 71, cores: 8, threads: STEADY },
    gpu: {
        name: "NVIDIA GeForce RTX 4070 SUPER",
        load: 21,
        temp: 47,
        tmax: 90,
        ghz: 2.31,
        peak: 38,
        vram: [3.1, 12],
        watts: 68,
        limitPct: null,
    },
    mem: { usedGb: 14.2, totalGb: 32, cachedGb: 9.6, speed: 6000, slots: "2 of 4", ddr: "DDR5" },
    drives: [
        { letter: "C", name: "Windows", kind: "SSD", usedGb: 612, totalGb: 931 },
        { letter: "D", name: "Games", kind: "SSD", usedGb: 1410, totalGb: 1863 },
        { letter: "E", name: "Backup", kind: "HDD", usedGb: 1200, totalGb: 3726 },
    ],
    net: {
        kind: "wifi",
        name: "Lantern Home",
        band: "5 GHz",
        signal: 4,
        linkMbps: 1201,
        routerMs: 2,
        internet: { ms: 14 },
        downMbps: 3.2,
        upMbps: 0.4,
        last: { down: 487, up: 41.8, ping: 13, jitter: 2, ago: "2 h ago", where: "Cloudflare · Toronto" },
    },
};

export const SCENES = {
    calm: CALM,
    hot: {
        ...CALM,
        cpu: {
            ...CALM.cpu,
            load: 96,
            temp: 89,
            ghz: 5.05,
            peak: 100,
            threads: STEADY.map((_, i) => 84 + ((i * 7) % 16)),
        },
        gpu: { ...CALM.gpu, load: 99, temp: 78, ghz: 2.61, peak: 100, vram: [10.4, 12], watts: 214 },
        mem: { ...CALM.mem, usedGb: 23.8, cachedGb: 5.1 },
    },
    full: { ...CALM, drives: CALM.drives.map((d) => (d.letter === "D" ? { ...d, usedGb: 1752 } : d)) },
    nosensor: { ...CALM, cpu: { ...CALM.cpu, temp: null }, gpu: { ...CALM.gpu, temp: null } },
    busy: { ...CALM, net: { ...CALM.net, downMbps: 412, upMbps: 2.1 } },
    nointernet: { ...CALM, net: { ...CALM.net, internet: "none", downMbps: 0, upMbps: 0 } },
    ethernet: {
        ...CALM,
        net: {
            ...CALM.net,
            kind: "ethernet",
            name: "Ethernet",
            band: null,
            signal: null,
            linkMbps: 2500,
            routerMs: 1,
            internet: { ms: 11 },
        },
    },
} satisfies Record<string, SystemFrame>;
export type SceneName = keyof typeof SCENES;

// Deterministic stand-in minute until the sampler lands; ends exactly on `end`.
export function minute(seed: number, end: number, swing = 14, n = 40): number[] {
    return Array.from({ length: n }, (_, i) => {
        const k = i / (n - 1);
        const v =
            end * (0.62 + 0.38 * k) +
            swing * Math.sin(i * 0.55 + seed) * (1 - k * 0.5) +
            (swing / 2) * Math.sin(i * 1.7 + seed * 2);
        return i === n - 1 ? end : Math.max(2, Math.min(100, v));
    });
}

// Quadratic-smoothed polyline through the points, shared by every trace.
export function smooth(pts: readonly (readonly [number, number])[]): string {
    if (pts.length === 0) return "";
    const d = pts.reduce((acc, [x, y], i) => {
        if (!i) return `M${x.toFixed(1)} ${y.toFixed(1)}`;
        const [px, py] = pts[i - 1];
        return `${acc} Q${px.toFixed(1)} ${py.toFixed(1)} ${((px + x) / 2).toFixed(1)} ${((py + y) / 2).toFixed(1)}`;
    }, "");
    const last = pts[pts.length - 1];
    return `${d} L${last[0].toFixed(1)} ${last[1].toFixed(1)}`;
}

// Seconds before "now" of sample `i` in a minute-long series of `n`.
export const ago = (i: number, n: number) => Math.round(((n - 1 - i) / (n - 1)) * 60);
export const agoLabel = (i: number, n: number) => (i === n - 1 ? "now" : `${ago(i, n)} s ago`);

// Sample under the pointer for a trace drawn from `left` for `span` SVG units.
export function scrubAt(e: PointerEvent, svg: SVGSVGElement, left: number, span: number, n: number): number {
    const r = svg.getBoundingClientRect();
    const k = r.width / svg.viewBox.baseVal.width;
    return computeScrubIndex(e.clientX, r.left + left * k, span * k, n);
}
