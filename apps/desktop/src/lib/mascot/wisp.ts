import { ATTENTION, EMOTIONS, PERK, RANGES, STYLE, ambient, gazeFor, render, route } from "./rig.ts";
import { pose, type Face } from "./face.ts";
import type { EmotionName, Lod, Mode, Param, Params, TintName } from "./rig.ts";

export type Spring = { k: number; c: number };
export type SpringState = { x: number; v: number; t: number };
export type WispOptions = {
    mode?: Mode;
    tint?: TintName;
    lod?: Lod;
    follow?: boolean;
    calm?: boolean;
    base?: Face;
    dozed?: boolean;
    paused?: boolean;
};

// Cursor feeds and island morphs move the wisp for ~520 ms; a rect older than that is measured again.
const RECT_TTL_MS = 520;
// Below this lid opening the eyes are shut, so there is nothing to blink.
const SHUT = 0.12;

// Copies b's attributes onto the live tree a; false when the shapes differ and a must be replaced.
export function syncNode(a: Element, b: Element): boolean {
    if (a.tagName !== b.tagName || a.childElementCount !== b.childElementCount) return false;
    for (const { name, value } of b.attributes) if (a.getAttribute(name) !== value) a.setAttribute(name, value);
    for (const { name } of Array.from(a.attributes)) if (!b.hasAttribute(name)) a.removeAttribute(name);
    for (let i = 0; i < a.children.length; i++) if (!syncNode(a.children[i], b.children[i])) return false;
    return true;
}

export const lodFor = (height: number): Lod => ((height * 24) / 62 <= 16 ? "rest" : "full");
// The frame keeps headroom above the brows for raised expressions; at rest the brow-to-lid box centres on y = -4.8.
export const restLift = (height: number) => ((-4.8 - (-38 + 62 / 2)) * height) / 62;

// Tori house springs as stiffness and damping for a unit mass.
const spring = (response: number, ratio: number): Spring => {
    const w = (2 * Math.PI) / response;
    return { k: w * w, c: 2 * ratio * w };
};
export const SNAP = spring(0.2, 0.88),
    GLIDE = spring(0.32, 0.93);

// Brows, head and gaze lead, lids follow, then the eye itself.
const GROUPS: { keys: Param[]; delay: number }[] = [
    { keys: ["browLift", "browTilt", "browArch", "browSkew", "headTilt", "gazeX", "gazeY", "track"], delay: 0 },
    { keys: ["open", "lidTilt", "lidArch", "lowerLift", "smile"], delay: 40 },
    { keys: ["pupil", "spark", "glow", "swirl", "blush", "sleep", "think"], delay: 80 },
];
const KEYS = Object.keys(RANGES) as Param[];

// Semi-implicit Euler is stable only while 4 − 2c·h − k·h² > 0 (h < ~29 ms for SNAP), so substep at ≤ 1/120 s.
export function step(s: SpringState, sp: Spring, dt: number): boolean {
    const n = Math.ceil(dt * 120),
        h = dt / n;
    for (let i = 0; i < n; i++) {
        s.v += (sp.k * (s.t - s.x) - sp.c * s.v) * h;
        s.x += s.v * h;
    }
    if (Math.abs(s.t - s.x) > 1e-3 || Math.abs(s.v) > 1e-3) return true;
    s.x = s.t;
    s.v = 0;
    return false;
}

const easeIn = (t: number) => t * t,
    easeOut = (t: number) => 1 - Math.pow(1 - t, 3);
let uid = 0;

export function createWisp(el: HTMLElement, options: WispOptions = {}) {
    const opts = {
        mode: "dark" as Mode,
        tint: "lantern" as TintName,
        lod: "full" as Lod,
        follow: true,
        calm: undefined as boolean | undefined,
        base: {} as Face,
        dozed: false,
        paused: false,
        ...options,
    };
    const reduce = matchMedia("(prefers-reduced-motion: reduce)");
    const isCalm = () => opts.calm ?? reduce.matches;
    const id = `wisp${++uid}`;
    const state = Object.fromEntries(
        KEYS.map((k) => [k, { x: pose(opts.base)[k], v: 0, t: pose(opts.base)[k] }]),
    ) as Record<Param, SpringState>;
    const gaze: SpringState[] = [
        { x: 0, v: 0, t: 0 },
        { x: 0, v: 0, t: 0 },
    ];
    const timers = new Set<number>();
    let current: EmotionName = "neutral",
        goal: EmotionName = "neutral",
        blinkTimer = 0,
        idleTimer = 0,
        idleAt = 0,
        settleTimer = 0,
        perkTimer = 0,
        relaxed = false;
    let pointer: [number, number] | null = null,
        blinkStart = -1,
        blinkSlow = 1,
        raf = 0,
        last = 0,
        dirty = true,
        ambKey = "",
        baseKey = JSON.stringify(opts.base),
        rect: DOMRect | null = null,
        rectAt = 0,
        mounted: Element | null = null,
        mountedKey = "";

    if (!document.getElementById("wisp-style")) {
        const s = document.createElement("style");
        s.id = "wisp-style";
        s.textContent = STYLE;
        document.head.append(s);
    }
    el.classList.add("wisp");
    const syncDozed = () => {
        if (opts.dozed) el.dataset.dozed = "true";
        else delete el.dataset.dozed;
    };
    syncDozed();
    el.innerHTML = '<div class="wisp-svg"></div><div class="wisp-ambient"></div>';
    const svgHost = el.firstElementChild as HTMLElement,
        ambHost = el.lastElementChild as HTMLElement;
    const parsed = document.createElement("template");
    const bounds = () => {
        const t = performance.now();
        if (!rect || t - rectAt > RECT_TTL_MS) {
            rect = el.getBoundingClientRect();
            rectAt = t;
        }
        return rect;
    };
    const resize = new ResizeObserver(() => (rect = null));
    resize.observe(el);
    const onResize = () => (rect = null);
    addEventListener("resize", onResize);

    const later = (fn: () => void, ms: number) => {
        const id = window.setTimeout(() => {
            timers.delete(id);
            fn();
        }, ms);
        timers.add(id);
    };
    const kick = () => {
        if (!raf) {
            last = performance.now();
            raf = requestAnimationFrame(tick);
        }
    };

    function target(params: Partial<Params>) {
        const goal = pose(opts.base, params);
        for (const g of GROUPS) {
            later(() => {
                for (const k of g.keys) {
                    state[k].t = goal[k];
                    if (isCalm()) {
                        state[k].x = goal[k];
                        state[k].v = 0;
                        dirty = true;
                    }
                }
                retarget();
            }, g.delay);
        }
    }

    // Walks the route one stop at a time; a new pick cancels whatever is still queued and starts from the pose reached so far.
    function setEmotion(name: EmotionName, via = true) {
        timers.forEach(clearTimeout);
        timers.clear();
        goal = name;
        syncBlink();
        const from = current,
            stops = via ? route(current, name) : [name];
        let at = 0;
        for (const stop of stops) {
            later(() => {
                current = stop;
                target(EMOTIONS[stop].params);
                if (stop === "waking") {
                    later(blink, 160);
                    later(blink, 420);
                }
                syncIdle();
                syncBlink();
            }, at);
            at += EMOTIONS[stop].hold ?? 0;
        }
        // People blink at the seam between expressions, and always once a stretch of focus ends.
        if (name !== from && !stops.includes("waking") && !isCalm() && (from === "focused" || Math.random() < 0.3))
            later(() => canBlink() && blink(), at + 120);
    }

    function retarget() {
        let look: [number, number] = [state.gazeX.t, state.gazeY.t];
        if (opts.follow && pointer && !isCalm()) {
            const r = bounds();
            const [lx, ly] = gazeFor(pointer[0] - (r.left + r.width / 2), pointer[1] - (r.top + r.height * 0.61));
            const tr = state.track.t * (relaxed ? ATTENTION.held : 1);
            look = [look[0] + (lx - look[0]) * tr, look[1] + (ly - look[1]) * tr];
        }
        gaze.forEach((g, i) => {
            g.t = look[i];
            if (isCalm()) {
                g.x = g.t;
                g.v = 0;
                dirty = true;
            }
        });
        kick();
    }

    const canBlink = () => !document.hidden && state.open.t > 0.25 && state.sleep.t < 0.1;
    function blink() {
        blinkStart = performance.now();
        blinkSlow = current === "drowsy" ? 2 : 1;
        kick();
    }
    function blinkValue(now: number) {
        if (blinkStart < 0) return 0;
        const t = (now - blinkStart) / blinkSlow;
        if (t < 70) return easeIn(t / 70);
        if (t < 110) return 1;
        if (t < 230) return 1 - easeOut((t - 110) / 120);
        blinkStart = -1;
        return 0;
    }
    const blinks = () => !opts.paused && pose(opts.base, EMOTIONS[goal].params).open > SHUT;
    function scheduleBlink() {
        blinkTimer = window.setTimeout(
            () => {
                blinkTimer = 0;
                if (canBlink()) {
                    blink();
                    if (!isCalm() && Math.random() < 0.15) later(blink, 260);
                }
                syncBlink();
            },
            ((isCalm() ? 7000 : 2600) + Math.random() * 3400) * (current === "focused" ? 1.6 : 1),
        );
    }
    // Shut eyes (asleep, happy) and a paused wisp have nothing to blink, so no timer runs for them.
    function syncBlink() {
        if (blinks() && !blinkTimer) scheduleBlink();
        else if (!blinks() && blinkTimer) {
            clearTimeout(blinkTimer);
            blinkTimer = 0;
        }
    }

    // An emotion with idle poses (Thinking) drifts between them while it holds, so the brows keep pondering.
    function scheduleIdle() {
        idleTimer = window.setTimeout(
            () => {
                idleTimer = 0;
                const poses = EMOTIONS[current].idle;
                if (poses && current === goal && !isCalm() && !document.hidden) {
                    idleAt = (idleAt + 1) % poses.length;
                    for (const [k, v] of Object.entries(poses[idleAt]) as [Param, number][]) state[k].t = v;
                    retarget();
                }
                syncIdle();
            },
            1800 + Math.random() * 1400,
        );
    }
    function syncIdle() {
        const want = Boolean(EMOTIONS[current].idle?.length) && !isCalm() && !opts.paused;
        if (want && !idleTimer) scheduleIdle();
        else if (!want && idleTimer) {
            clearTimeout(idleTimer);
            idleTimer = 0;
        }
    }

    // "The light comes on" when the pointer enters the island: a choice the user made, so it never fires on its own.
    function perk() {
        if (isCalm() || perkTimer || state.sleep.t > 0.1 || state.open.t < 0.25) return;
        const bumped: Partial<Record<Param, number>> = {};
        for (const k of ["open", "pupil", "spark"] as const) {
            bumped[k] = Math.min(RANGES[k][1], state[k].t + PERK[k]);
            state[k].t = bumped[k];
        }
        kick();
        perkTimer = window.setTimeout(() => {
            perkTimer = 0;
            const rest = pose(opts.base, EMOTIONS[current].params);
            // Only undo what the perk set; an emotion picked meanwhile keeps its own targets.
            for (const [k, v] of Object.entries(bumped) as [Param, number][])
                if (state[k].t === v) state[k].t = rest[k];
            kick();
        }, PERK.ms);
    }

    function params(b: number): Params {
        const p = { blink: b, gazeX: gaze[0].x, gazeY: gaze[1].x } as Params;
        for (const k of KEYS) if (k !== "gazeX" && k !== "gazeY") p[k] = state[k].x;
        return p;
    }

    // Blinks and glides only change numbers, so the tree is kept and its attributes patched; the blur filters stay alive.
    function patchSvg(markup: string, key: string) {
        parsed.innerHTML = markup;
        const next = parsed.content.firstElementChild!;
        if (mounted && key === mountedKey && syncNode(mounted, next)) return;
        svgHost.replaceChildren(next);
        mounted = next;
        mountedKey = key;
    }

    function draw(b: number) {
        const p = params(b);
        patchSvg(
            render(p, { mode: opts.mode, tint: opts.tint, lod: opts.lod, id, ambient: "none" }),
            [opts.mode, opts.tint, opts.lod, p.blush > 0.01, p.swirl > 0.01, p.swirl < 0.5].join(),
        );
        const a = ambient(p, opts);
        if (a.html !== ambKey) {
            ambHost.innerHTML = a.html;
            ambKey = a.html;
        }
        for (const c of ambHost.children as HTMLCollectionOf<HTMLElement>)
            c.style.opacity = String(a.opacity[c.dataset.amb as "z" | "dots"]);
    }

    // Pointer moves only re-translate the gaze groups; paths are rebuilt only while the expression or a blink is moving.
    function applyGaze() {
        const [gx, gy] = [gaze[0].x, gaze[1].x];
        for (const node of svgHost.querySelectorAll<SVGElement>("[data-gaze]")) {
            const [fx, fy] = node.dataset.gaze!.split(" ").map(Number);
            node.setAttribute(
                node.tagName === "linearGradient" ? "gradientTransform" : "transform",
                `translate(${Math.round(gx * fx * 100) / 100} ${Math.round(gy * fy * 100) / 100})`,
            );
        }
    }

    function tick(now: number) {
        const dt = Math.min((now - last) / 1000, 1 / 30);
        last = now;
        let shape = dirty,
            gazeMoved = false,
            moving = false;
        for (const k of KEYS) {
            const x = state[k].x;
            moving = step(state[k], GLIDE, dt) || moving;
            if (state[k].x !== x) shape = true;
        }
        for (const g of gaze) {
            const x = g.x;
            moving = step(g, SNAP, dt) || moving;
            if (g.x !== x) gazeMoved = true;
        }
        const blinking = blinkStart >= 0,
            b = blinkValue(now);
        if (shape || blinking) draw(b);
        else if (gazeMoved) applyGaze();
        dirty = false;
        raf = moving || blinkStart >= 0 ? requestAnimationFrame(tick) : 0;
    }

    const onMove = (e: PointerEvent) => look(e.clientX, e.clientY);
    const onLeave = () => look(null);
    // Also the hook for a cursor position from outside this window, e.g. a global cursor event from the shell.
    // A moving pointer is noticed; once it has been still for ATTENTION.settle ms the gaze relaxes instead of staring.
    function look(x: number | null, y = 0) {
        pointer = x === null ? null : [x, y];
        relaxed = false;
        clearTimeout(settleTimer);
        if (pointer)
            settleTimer = window.setTimeout(() => {
                relaxed = true;
                retarget();
            }, ATTENTION.settle);
        retarget();
    }
    addEventListener("pointermove", onMove);
    document.documentElement.addEventListener("pointerleave", onLeave);
    const onReduce = () => {
        retarget();
        syncIdle();
    };
    reduce.addEventListener("change", onReduce);
    syncBlink();
    syncIdle();
    kick();

    return {
        setEmotion,
        blink,
        perk,
        look,
        set(next: WispOptions) {
            Object.assign(opts, next);
            rect = null;
            syncDozed();
            syncBlink();
            syncIdle();
            const key = JSON.stringify(opts.base);
            if (key !== baseKey) {
                baseKey = key;
                target(EMOTIONS[current].params);
            }
            dirty = true;
            ambKey = "";
            retarget();
        },
        destroy() {
            timers.forEach(clearTimeout);
            clearTimeout(blinkTimer);
            clearTimeout(idleTimer);
            clearTimeout(settleTimer);
            clearTimeout(perkTimer);
            cancelAnimationFrame(raf);
            removeEventListener("pointermove", onMove);
            document.documentElement.removeEventListener("pointerleave", onLeave);
            reduce.removeEventListener("change", onReduce);
            removeEventListener("resize", onResize);
            resize.disconnect();
            el.replaceChildren();
        },
    };
}

export type Wisp = ReturnType<typeof createWisp>;
