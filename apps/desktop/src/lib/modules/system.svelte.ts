import { cancelSpeedTest, hasSampler, speedTest, watchSystem } from "../platform/system.ts";
import { settings } from "../settings.svelte.ts";
import {
    SCENES,
    minute,
    peak,
    pushSample,
    speedResult,
    type SceneName,
    type SystemFrame,
    type Wire,
} from "./system.ts";

export type SpeedMode = "ready" | "testing" | "result" | "stopped";
export const PHASES = ["Ping", "Download", "Upload"] as const;
type Series = "cpu" | "gpu" | "mem" | "down" | "up";

const BLANK = () => Array.from({ length: 60 }, () => 0);

class System {
    live = $state<Wire | null>(null);
    history = $state<Record<Series, number[]>>({
        cpu: BLANK(),
        gpu: BLANK(),
        mem: BLANK(),
        down: BLANK(),
        up: BLANK(),
    });
    now = $state(Date.now());

    // The browser preview has no sampler, so `?scene=` picks a fixture there; in the app the page waits for the first frame.
    private fixture: SystemFrame | null = (() => {
        if (hasSampler()) return null;
        const asked = new URLSearchParams(location.search).get("scene");
        return SCENES[(asked && asked in SCENES ? asked : "calm") as SceneName];
    })();

    frame = $derived.by((): SystemFrame | null => {
        const w = this.live;
        if (!w) return this.fixture;
        const last = settings.lastSpeedTest ? speedResult(settings.lastSpeedTest, this.now) : null;
        return {
            ...w,
            cpu: { ...w.cpu, peak: peak(this.history.cpu) },
            gpu: { ...w.gpu, peak: peak(this.history.gpu) },
            net: { ...w.net, last },
        };
    });

    series(kind: Series): readonly number[] {
        const f = this.fixture;
        if (this.live || !f) return this.history[kind];
        const offline = f.net.internet === "none";
        const net = (seed: number, rate: number) => {
            const r = offline ? (kind === "down" ? 3.2 : 0.4) : rate;
            const out = minute(seed, 60, 26).map((v) => (v / 60) * r);
            return offline ? out.map((v, i) => (i < 26 ? v : 0)) : out;
        };
        if (kind === "down") return net(3, f.net.downMbps);
        if (kind === "up") return net(8, f.net.upMbps);
        if (kind === "mem") return minute(1, Math.round((f.mem.usedGb / f.mem.totalGb) * 100), 4);
        return minute(kind === "cpu" ? 5 : 11, f[kind].load, 14);
    }

    follow() {
        return watchSystem((w) => {
            this.live = w;
            this.now = Date.now();
            const h = this.history;
            this.history = {
                cpu: pushSample(h.cpu, w.cpu.load),
                gpu: pushSample(h.gpu, w.gpu.load),
                mem: pushSample(h.mem, (w.mem.usedGb / (w.mem.totalGb || 1)) * 100),
                down: pushSample(h.down, w.net.downMbps),
                up: pushSample(h.up, w.net.upMbps),
            };
        });
    }
}

export const system = new System();

class SpeedTest {
    mode = $state<SpeedMode>("ready");
    phase = $state(0);
    progress = $state(0);
    live = $state(0);
    ping = $state(0);
    jitter = $state(0);
    city = $state("");
    reason = $state("");
    private run = 0;

    start() {
        const run = ++this.run;
        Object.assign(this, { mode: "testing", phase: 0, progress: 0, live: 0, reason: "" });
        void speedTest((e) => {
            if (run !== this.run) return;
            if (e.event === "server") this.city = e.city;
            else if (e.event === "ping") Object.assign(this, { ping: e.ms, jitter: e.jitter, phase: 1, progress: 0 });
            else if (e.event === "live") Object.assign(this, { phase: e.phase, live: e.mbps, progress: e.progress });
            else if (e.event === "stopped") Object.assign(this, { mode: "stopped", reason: e.reason });
            else {
                settings.lastSpeedTest = {
                    down: e.down,
                    up: e.up,
                    ping: e.ping,
                    jitter: e.jitter,
                    at: Date.now(),
                    where: `Cloudflare${this.city ? ` · ${this.city}` : ""}`,
                };
                this.mode = "result";
            }
        });
    }

    cancel() {
        if (this.mode === "testing") cancelSpeedTest();
        this.run++;
        this.mode = "ready";
    }
}

export const speed = new SpeedTest();
