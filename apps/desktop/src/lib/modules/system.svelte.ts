import {
    cancelSpeedTest,
    cpuTemperature,
    hasSampler,
    sensors as runSensors,
    sensorsStatus,
    speedTest,
    watchSystem,
    type SensorStatus,
} from "../platform/system.ts";
import { settings } from "../settings.svelte.ts";
import { minute, peak, pushSample, ratedMax, speedResult, type SystemFrame, type Wire } from "./system.ts";
import type { SceneName } from "./systemFixtures.ts";

// Browser-preview scenes; a Tauri build drops them with the import.
const fixtures = __WISP_PREVIEW__ && !hasSampler() ? await import("./systemFixtures.ts") : null;

export type SpeedMode = "ready" | "testing" | "result" | "stopped";
export const PHASES = ["Ping", "Download", "Upload"] as const;
type Series = "cpu" | "gpu" | "mem" | "down" | "up";

export type SheetStep = "ask" | "waiting" | "declined" | "error";

class Sensors {
    status = $state<SensorStatus>({ service: false, pawnio: false, pawnioByWisp: false, outdated: false });
    sheet = $state<SheetStep | null>(null);
    reason = $state("");
    /** Allowed, and the first reading hasn't landed yet. */
    awaiting = $state(false);
    /** The first reading just landed: the page rings it once. */
    fresh = $state(false);
    private run = 0;
    private updated = false;

    async refresh() {
        this.status = await sensorsStatus();
    }

    private on() {
        settings.cpuTemperature = true;
        cpuTemperature(true);
        this.awaiting = true;
    }

    // Once the service is installed Wisp never asks again; Allow only turns the reading back on.
    ask() {
        if (this.status.service) this.on();
        else this.sheet = "ask";
    }

    close() {
        this.run++;
        this.sheet = null;
    }

    // A newer Wisp brought a changed service: swap it in once per session; declining keeps the old one running.
    async update() {
        if (!this.status.outdated || this.updated) return;
        this.updated = true;
        await this.allow(true);
    }

    async allow(update = false) {
        const run = ++this.run;
        this.sheet = "waiting";
        const failed = await runSensors("allow");
        // Cancel only closes the sheet; an approval that still went through counts.
        if (failed === null) {
            this.on();
            void this.refresh();
        }
        if (run !== this.run) return;
        if (failed === null || update) {
            this.sheet = null;
        } else if (failed === "declined") {
            this.sheet = "declined";
        } else {
            this.reason = failed;
            this.sheet = "error";
        }
    }

    async remove(): Promise<string | null> {
        const failed = await runSensors("remove");
        await this.refresh();
        return failed;
    }

    reading(temp: number | null) {
        if (!this.awaiting || temp === null) return;
        this.awaiting = false;
        this.fresh = true;
        setTimeout(() => (this.fresh = false), 2400);
    }
}

export const sensors = new Sensors();

const BLANK = () => Array.from({ length: 60 }, () => 0);

class System {
    live = $state.raw<Wire | null>(null);
    history = $state.raw<Record<Series, number[]>>({
        cpu: BLANK(),
        gpu: BLANK(),
        mem: BLANK(),
        down: BLANK(),
        up: BLANK(),
    });
    now = $state(Date.now());
    ticks = $state(0);

    // The browser preview has no sampler, so `?scene=` picks a fixture there; in the app the page waits for the first frame.
    private fixture: SystemFrame | null = (() => {
        if (!fixtures) return null;
        const asked = new URLSearchParams(location.search).get("scene");
        if (asked === "pending") return null;
        return fixtures.SCENES[(asked && asked in fixtures.SCENES ? asked : "calm") as SceneName];
    })();

    frame = $derived.by((): SystemFrame | null => {
        const w = this.live;
        if (!w) return this.fixture;
        const last = settings.lastSpeedTest ? speedResult(settings.lastSpeedTest, this.now) : null;
        return {
            ...w,
            cpu: { ...w.cpu, tmax: ratedMax(w.cpu.name, w.cpu.tmax), peak: peak(this.history.cpu) },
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
            this.ticks++;
            sensors.reading(w.cpu.temp);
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
