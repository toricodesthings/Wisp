import { test } from "node:test";
import assert from "node:assert/strict";
import { GLIDE, SNAP, createWisp, lodFor, restLift, step, syncNode } from "../../../../src/lib/mascot/wisp.ts";

class StubEl {
    tagName: string;
    attrs = new Map<string, string>();
    children: StubEl[] = [];
    dataset: Record<string, string> = {};
    style: Record<string, string> = {};
    classes = new Set<string>();
    id = "";
    textContent = "";
    private _html = "";
    constructor(tag: string, attrs: Record<string, string> = {}, children: StubEl[] = []) {
        this.tagName = tag;
        for (const [k, v] of Object.entries(attrs)) this.attrs.set(k, v);
        this.children = children;
    }
    get childElementCount() {
        return this.children.length;
    }
    get firstElementChild() {
        return this.children[0] ?? null;
    }
    get lastElementChild() {
        return this.children.at(-1) ?? null;
    }
    get attributes() {
        return [...this.attrs.entries()].map(([name, value]) => ({ name, value }));
    }
    get classList() {
        return { add: (c: string) => this.classes.add(c) };
    }
    getAttribute(k: string) {
        return this.attrs.get(k) ?? null;
    }
    setAttribute(k: string, v: string) {
        this.attrs.set(k, v);
    }
    hasAttribute(k: string) {
        return this.attrs.has(k);
    }
    removeAttribute(k: string) {
        this.attrs.delete(k);
    }
    append(...nodes: StubEl[]) {
        this.children.push(...nodes);
    }
    replaceChildren(...nodes: StubEl[]) {
        this.children = nodes;
    }
    get innerHTML() {
        return this._html;
    }
    set innerHTML(html: string) {
        this._html = html;
        if (html.includes("wisp-svg")) {
            this.children = [new StubEl("DIV"), new StubEl("DIV")];
        } else if (html.includes("data-amb")) {
            const c = new StubEl("SPAN");
            c.dataset.amb = html.includes('data-amb="z"') ? "z" : "dots";
            this.children = [c];
        } else {
            this.children = [];
        }
    }
    getBoundingClientRect() {
        return { left: 100, top: 20, width: 80, height: 40 };
    }
    querySelectorAll() {
        const g = new StubEl("g");
        g.dataset.gaze = "1 0.5";
        const lg = new StubEl("linearGradient");
        lg.dataset.gaze = "0.5 0.25";
        return [g, lg];
    }
}

test("lodFor, restLift, step, and syncNode handle pure mascot physics and DOM patching", () => {
    assert.equal(lodFor(30), "rest");
    assert.equal(lodFor(62), "full");
    assert.ok(restLift(62) > 0);

    const s = { x: 0, v: 0, t: 1 };
    let moving = true;
    for (let i = 0; i < 120 && moving; i++) moving = step(s, SNAP, 1 / 60);
    assert.equal(moving, false);
    assert.equal(s.x, 1);
    assert.equal(s.v, 0);

    const g = { x: 0, v: 0, t: 1 };
    assert.equal(step(g, GLIDE, 1 / 60), true);

    const a = new StubEl("svg", { id: "a", old: "1" }, [new StubEl("path", { d: "M0 0" })]);
    const b = new StubEl("svg", { id: "b" }, [new StubEl("path", { d: "M1 1" })]);
    assert.equal(syncNode(a as never, b as never), true);
    assert.equal(a.getAttribute("id"), "b");
    assert.equal(a.hasAttribute("old"), false);
    assert.equal(a.children[0].getAttribute("d"), "M1 1");

    const mismatch = new StubEl("g");
    assert.equal(syncNode(a as never, mismatch as never), false);
    const childMismatch = new StubEl("svg", {}, [new StubEl("g")]);
    assert.equal(syncNode(a as never, childMismatch as never), false);
});

function installWispEnv() {
    const saved = {
        document: globalThis.document,
        window: globalThis.window,
        matchMedia: globalThis.matchMedia,
        ResizeObserver: globalThis.ResizeObserver,
        requestAnimationFrame: globalThis.requestAnimationFrame,
        cancelAnimationFrame: globalThis.cancelAnimationFrame,
        addEventListener: globalThis.addEventListener,
        removeEventListener: globalThis.removeEventListener,
        clearTimeout: globalThis.clearTimeout,
        performance: globalThis.performance,
    };

    let now = 1000;
    let nextTimer = 1;
    let nextRaf = 1;
    const timers = new Map<number, { fn: () => void; at: number }>();
    const rafs = new Map<number, (t: number) => void>();
    const head = new StubEl("HEAD");
    const docListeners = new Map<string, () => void>();
    const winListeners = new Map<string, (e: unknown) => void>();
    let reduceChange: (() => void) | undefined;
    let resizeCb: (() => void) | undefined;

    globalThis.performance = { now: () => now } as never;
    globalThis.matchMedia = (() => ({
        matches: false,
        addEventListener: (_: string, fn: () => void) => (reduceChange = fn),
        removeEventListener: () => {},
    })) as never;
    globalThis.ResizeObserver = class {
        constructor(cb: () => void) {
            resizeCb = cb;
        }
        observe() {}
        disconnect() {}
    } as never;
    globalThis.requestAnimationFrame = ((fn: (t: number) => void) => {
        const id = nextRaf++;
        rafs.set(id, fn);
        return id;
    }) as never;
    globalThis.cancelAnimationFrame = ((id: number) => rafs.delete(id)) as never;
    globalThis.addEventListener = ((ev: string, fn: (e: unknown) => void) => winListeners.set(ev, fn)) as never;
    globalThis.removeEventListener = ((ev: string) => winListeners.delete(ev)) as never;
    globalThis.clearTimeout = ((id: number) => timers.delete(id)) as never;
    globalThis.window = {
        setTimeout: (fn: () => void, ms: number) => {
            const id = nextTimer++;
            timers.set(id, { fn, at: now + ms });
            return id;
        },
    } as never;
    globalThis.document = {
        hidden: false,
        head,
        documentElement: {
            addEventListener: (ev: string, fn: () => void) => docListeners.set(ev, fn),
            removeEventListener: (ev: string) => docListeners.delete(ev),
        },
        getElementById: (id: string) => head.children.find((c) => c.id === id) ?? null,
        createElement: (tag: string) => {
            if (tag !== "template") return new StubEl(tag);
            const tpl = {
                content: { firstElementChild: new StubEl("svg", { viewBox: "0 0 120 62" }) },
                set innerHTML(_v: string) {
                    tpl.content.firstElementChild = new StubEl("svg", { viewBox: "0 0 120 62" });
                },
            };
            return tpl;
        },
    } as never;

    const stepRaf = (dt: number) => {
        now += dt;
        const batch = [...rafs.entries()];
        rafs.clear();
        for (const [, fn] of batch) fn(now);
    };
    const flushTimers = (ms: number) => {
        now += ms;
        for (const [id, t] of Array.from(timers.entries())) {
            if (t.at <= now) {
                timers.delete(id);
                t.fn();
            }
        }
    };
    const restore = () => Object.assign(globalThis, saved);
    return {
        stepRaf,
        flushTimers,
        winListeners,
        docListeners,
        triggerReduce: () => reduceChange?.(),
        triggerResize: () => resizeCb?.(),
        restore,
    };
}

test("createWisp drives emotions, blinking, perk, gaze, idle poses, calm mode, and destroy", () => {
    const env = installWispEnv();
    try {
        const host = new StubEl("DIV");
        const w = createWisp(host as never, { dozed: true });
        assert.equal(host.dataset.dozed, "true");
        env.stepRaf(16);

        // Gaze move, settle, and leave
        env.winListeners.get("pointermove")?.({ clientX: 200, clientY: 50 });
        env.stepRaf(16);
        env.flushTimers(2000);
        env.stepRaf(16);
        env.docListeners.get("pointerleave")?.();
        env.triggerResize();
        env.triggerReduce();

        // Blink curve across open -> closed -> open -> done
        w.blink();
        env.stepRaf(40);
        env.stepRaf(50);
        env.stepRaf(80);
        env.stepRaf(120);

        // Perk and its undo timer
        w.perk();
        env.flushTimers(400);
        env.stepRaf(16);

        // Emotion routing: asleep -> waking -> neutral, plus thinking idle poses
        w.setEmotion("asleep", false);
        env.flushTimers(200);
        env.stepRaf(16);
        w.setEmotion("neutral", true);
        env.flushTimers(1000);
        env.stepRaf(16);

        w.setEmotion("thinking", false);
        env.flushTimers(4000);
        env.stepRaf(16);

        // Calm mode, dozed toggle, base change, paused
        w.set({ calm: true, dozed: false, base: { smile: 0.4 }, paused: true });
        assert.equal(host.dataset.dozed, undefined);
        w.setEmotion("focused", false);
        env.flushTimers(200);
        env.stepRaf(16);

        // Scheduled blink firing in normal mode
        w.set({ calm: false, paused: false });
        env.flushTimers(10_000);
        env.stepRaf(16);

        w.destroy();
        assert.equal(host.children.length, 0);
    } finally {
        env.restore();
    }
});

test("createWisp handles calm transitions, ambient z/dots updates, and gaze settle relaxation", () => {
    const env = installWispEnv();
    try {
        const host = new StubEl("DIV");
        const w = createWisp(host as never, { calm: true });
        w.setEmotion("asleep", false);
        env.flushTimers(200);
        env.stepRaf(16);

        w.set({ calm: false });
        w.setEmotion("thinking", false);
        env.flushTimers(4000);
        env.stepRaf(16);

        w.look(150, 40);
        env.flushTimers(3000);
        env.stepRaf(16);

        w.destroy();
    } finally {
        env.restore();
    }
});
