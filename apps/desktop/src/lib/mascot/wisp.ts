import {
    ACTING,
    ATTENTION,
    BLINK,
    EMOTIONS,
    PARTS,
    PERK,
    RANGES,
    SACCADE,
    SPRINGS,
    STYLE,
    ambient,
    gazeFor,
    render,
    route,
} from "./rig.ts";
import { pose, type Face } from "./face.ts";
import type { Acting, EmotionName, Lod, Mode, Param, Params, Part, Pose, SpringName, TintName } from "./rig.ts";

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

const RECT_TTL_MS = 520;
const SHUT = 0.12;

// Splitting markup on quotes alternates structure (even) and attribute values (odd), so a redraw needs no second DOM tree.
// False when the structure differs and the live tree must be replaced.
export function patchValues(live: { value: string }[], prev: string[], next: string[]): boolean {
    if (prev.length !== next.length || live.length !== next.length >> 1) return false;
    for (let i = 0; i < next.length; i += 2) if (prev[i] !== next[i]) return false;
    live.forEach((attr, i) => {
        const value = next[2 * i + 1];
        if (attr.value !== value) attr.value = value;
    });
    return true;
}

export const lodFor = (height: number): Lod => ((height * 24) / 62 <= 16 ? "rest" : "full");
export const restLift = (height: number) => ((-4.8 - (-38 + 62 / 2)) * height) / 62;

const spring = (response: number, ratio: number): Spring => {
    const w = (2 * Math.PI) / response;
    return { k: w * w, c: 2 * ratio * w };
};
const SP = Object.fromEntries(
    Object.entries(SPRINGS).map(([name, [response, ratio]]) => [name, spring(response, ratio)]),
) as Record<SpringName, Spring>;
export const SNAP = SP.snap,
    GLIDE = SP.glide;

const KEYS = Object.keys(RANGES) as Param[];
type Look = [SpringState, SpringState];
const still = (): Look => [
    { x: 0, v: 0, t: 0 },
    { x: 0, v: 0, t: 0 },
];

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
    const springOf = Object.fromEntries(KEYS.map((k) => [k, GLIDE])) as Record<Param, Spring>;
    // A fixation both eyes (dart) and the head (follow) spring toward; the eye on the side of a jump leads.
    let fix: [number, number] = [0, 0],
        pending: { eye: number; at: number } | null = null,
        blinkLead = 1;
    const eyes: [Look, Look] = [still(), still()],
        head = still();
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
        blinkDepth = 1,
        raf = 0,
        last = 0,
        dirty = true,
        ambKey = "",
        baseKey = JSON.stringify(opts.base),
        rect: DOMRect | null = null,
        rectAt = 0,
        drawn: string[] = [],
        attrs: Attr[] = [],
        gazers: { node: SVGElement; look: Look; fx: number; fy: number }[] = [];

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

    const aim = (k: Param, v: number, sp: Spring) => {
        state[k].t = v;
        springOf[k] = sp;
        if (isCalm()) {
            state[k].x = v;
            state[k].v = 0;
            dirty = true;
        }
    };

    // Acts an emotion: an optional wind-up pose first, then each part on its own spring and start time.
    function target(params: Partial<Params>, name?: EmotionName) {
        const goal = pose(opts.base, params),
            act: Acting = (name && ACTING[name]) || ACTING.default;
        const at = windUp(act);
        for (const part of Object.keys(PARTS) as Part[]) {
            const [sp, delay] = act[part] ?? ACTING.default[part];
            later(
                () => {
                    for (const k of PARTS[part]) aim(k, goal[k], SP[sp]);
                    retarget(true);
                },
                isCalm() ? 0 : at + delay,
            );
        }
        const cue = act.blink;
        if (cue && !isCalm()) later(() => canBlink() && blink(1, cue.slow ? 1.8 : 1), at + cue.at);
        kick();
    }
    // The wind-up pose is held first (skipped in Calm); returns when the acting proper starts.
    function windUp(act: Acting) {
        if (!act.wind || isCalm()) return 0;
        for (const [k, v] of Object.entries(act.wind.pose) as [Param, number][]) aim(k, v, SP.pop);
        return act.wind.ms;
    }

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
                target(EMOTIONS[stop].params, stop);
                if (stop === "waking") {
                    later(() => blink(), 160);
                    later(() => blink(), 420);
                }
                syncIdle();
                syncBlink();
            }, at);
            at += EMOTIONS[stop].hold ?? 0;
        }
        if (name !== from && !stops.includes("waking") && !isCalm() && (from === "focused" || Math.random() < 0.3))
            later(() => canBlink() && blink(), at + 120);
    }

    // Fixation and saccade: while following the pointer the gaze holds until the target has moved SACCADE.hold, then jumps.
    function retarget(force = false) {
        const following = opts.follow && pointer !== null && !isCalm();
        const look = wanted(following);
        const jump = Math.hypot(look[0] - fix[0], look[1] - fix[1]);
        if (jump < 1e-3 || (!force && following && jump < SACCADE.hold)) return kick();
        saccade(look, jump);
        kick();
    }
    // The head and the eye on the side of the jump aim now, the other eye SACCADE.lead ms later; Calm snaps all three.
    function saccade(look: [number, number], jump: number) {
        const lead = look[0] >= fix[0] ? 1 : 0;
        fix = look;
        if (isCalm()) {
            for (const l of [head, ...eyes]) aimLook(l, true);
            pending = null;
            dirty = true;
            return;
        }
        aimLook(head);
        aimLook(eyes[lead]);
        pending = { eye: 1 - lead, at: performance.now() + SACCADE.lead };
        if (jump > SACCADE.blinkJump && blinks() && canBlink() && blinkStart < 0) blink(SACCADE.blinkDepth);
    }
    function wanted(following: boolean): [number, number] {
        const own: [number, number] = [state.gazeX.t, state.gazeY.t];
        if (!following || !pointer) return own;
        const r = bounds();
        const [lx, ly] = gazeFor(pointer[0] - (r.left + r.width / 2), pointer[1] - (r.top + r.height * 0.61));
        const tr = state.track.t * (relaxed ? ATTENTION.held : 1);
        return [own[0] + (lx - own[0]) * tr, own[1] + (ly - own[1]) * tr];
    }
    function aimLook(l: Look, snap = false) {
        l.forEach((s, i) => {
            s.t = fix[i];
            if (snap) {
                s.x = s.t;
                s.v = 0;
            }
        });
    }

    const canBlink = () => !document.hidden && state.open.t > 0.25 && state.sleep.t < 0.1;
    function blink(depth = 1, slow = current === "drowsy" ? 2 : 1) {
        blinkStart = performance.now();
        blinkDepth = depth;
        blinkSlow = slow;
        kick();
    }
    function blinkAt(t: number) {
        const c = BLINK.close * blinkSlow,
            h = BLINK.hold * blinkSlow,
            o = BLINK.open * blinkSlow;
        if (t < 0) return 0;
        if (t < c) return blinkDepth * easeIn(t / c);
        if (t < c + h) return blinkDepth;
        if (t < c + h + o) return blinkDepth * (1 - easeOut((t - c - h) / o));
        return -1;
    }
    // [left, right]: the eye on the side of the last glance leads by BLINK.lead ms.
    function blinkValues(now: number): [number, number] {
        if (blinkStart < 0) return [0, 0];
        const lead = Math.max(blinkAt(now - blinkStart), 0),
            trail = blinkAt(now - blinkStart - BLINK.lead);
        if (trail < 0) {
            blinkStart = -1;
            return [0, 0];
        }
        return blinkLead ? [trail, lead] : [lead, trail];
    }
    const blinks = () => !opts.paused && pose(opts.base, EMOTIONS[goal].params).open > SHUT;
    function scheduleBlink() {
        blinkTimer = window.setTimeout(
            () => {
                blinkTimer = 0;
                if (canBlink()) {
                    blink();
                    if (!isCalm() && Math.random() < 0.15) later(() => blink(), 260);
                }
                syncBlink();
            },
            ((isCalm() ? 7000 : 2600) + Math.random() * 3400) * (current === "focused" ? 1.6 : 1),
        );
    }
    function syncBlink() {
        if (blinks() && !blinkTimer) scheduleBlink();
        else if (!blinks() && blinkTimer) {
            clearTimeout(blinkTimer);
            blinkTimer = 0;
        }
    }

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
            for (const [k, v] of Object.entries(bumped) as [Param, number][])
                if (state[k].t === v) state[k].t = rest[k];
            kick();
        }, PERK.ms);
    }

    function params(b: [number, number]): Pose {
        const [l, r] = eyes;
        const p = {
            blink: Math.max(...b),
            blinks: b,
            gazes: [
                [l[0].x, l[1].x],
                [r[0].x, r[1].x],
            ],
            headX: head[0].x,
            headY: head[1].x,
        } as Pose;
        for (const k of KEYS) p[k] = state[k].x;
        p.gazeX = (l[0].x + r[0].x) / 2;
        p.gazeY = (l[1].x + r[1].x) / 2;
        return p;
    }

    // Blinks and glides only change numbers, so the tree is kept and its attributes patched; the blur filters stay alive.
    function patchSvg(markup: string) {
        const next = markup.split('"');
        if (!patchValues(attrs, drawn, next)) {
            svgHost.innerHTML = markup;
            attrs = Array.from(svgHost.querySelectorAll("*")).flatMap((node) => Array.from(node.attributes));
            gazers = Array.from(svgHost.querySelectorAll<SVGElement>("[data-gaze],[data-head]"), (node) => {
                const [fx, fy] = (node.dataset.head ?? node.dataset.gaze!).split(" ").map(Number);
                const look = node.dataset.head ? head : eyes[node.closest('[data-part="eye-right"]') ? 1 : 0];
                return { node, look, fx, fy };
            });
        }
        drawn = next;
    }

    function draw(b: [number, number]) {
        const p = params(b);
        patchSvg(render(p, { mode: opts.mode, tint: opts.tint, lod: opts.lod, id, ambient: "none" }));
        const a = ambient(p, opts);
        if (a.html !== ambKey) {
            ambHost.innerHTML = a.html;
            ambKey = a.html;
        }
        for (const c of ambHost.children as HTMLCollectionOf<HTMLElement>)
            c.style.opacity = String(a.opacity[c.dataset.amb as "z" | "dots"]);
    }

    function applyGaze() {
        for (const { node, look, fx, fy } of gazers)
            node.setAttribute(
                "transform",
                `translate(${Math.round(look[0].x * fx * 100) / 100} ${Math.round(look[1].x * fy * 100) / 100})`,
            );
    }

    function stepShapes(dt: number) {
        let changed = false,
            moving = false;
        for (const k of KEYS) {
            const x = state[k].x;
            moving = step(state[k], springOf[k], dt) || moving;
            changed ||= state[k].x !== x;
        }
        return { changed, moving };
    }

    // The trailing eye is aimed after this frame's step, so it always starts at least a frame behind the leader.
    function stepGaze(now: number, dt: number) {
        let changed = false,
            moving = false;
        for (const [l, sp] of [
            [head, SP.follow],
            [eyes[0], SP.dart],
            [eyes[1], SP.dart],
        ] as const)
            for (const g of l) {
                const x = g.x;
                moving = step(g, sp, dt) || moving;
                changed ||= g.x !== x;
            }
        if (pending && now >= pending.at) {
            aimLook(eyes[pending.eye]);
            blinkLead = 1 - pending.eye;
            pending = null;
        }
        return { changed, moving: moving || pending !== null || eyes.some((l) => l.some((g) => g.x !== g.t)) };
    }

    function tick(now: number) {
        const dt = Math.min((now - last) / 1000, 1 / 30);
        last = now;
        const shapes = stepShapes(dt);
        const looks = stepGaze(now, dt);
        const shape = dirty || shapes.changed;
        const moving = shapes.moving || looks.moving;
        const gazeMoved = looks.changed;
        const blinking = blinkStart >= 0,
            b = blinkValues(now);
        if (shape || blinking) draw(b);
        else if (gazeMoved) applyGaze();
        dirty = false;
        raf = moving || blinkStart >= 0 ? requestAnimationFrame(tick) : 0;
    }

    const onMove = (e: PointerEvent) => look(e.clientX, e.clientY);
    const onLeave = () => look(null);
    function look(x: number | null, y = 0) {
        pointer = x === null ? null : [x, y];
        relaxed = false;
        clearTimeout(settleTimer);
        if (pointer)
            settleTimer = window.setTimeout(() => {
                relaxed = true;
                retarget(true);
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
        blink: () => blink(),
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
