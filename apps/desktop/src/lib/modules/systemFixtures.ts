import type { SystemFrame } from "./system.ts";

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
