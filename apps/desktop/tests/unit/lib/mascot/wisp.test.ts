import { type TestContext, test } from "node:test";
import assert from "node:assert/strict";
import { GLIDE, SNAP, createWisp, step, type WispOptions } from "../../../../src/lib/mascot/wisp.ts";

const FRAME = 16;

class StubEl {
    children: StubEl[] = [];
    dataset: Record<string, string> = {};
    style: Record<string, string> = {};
    classList = { add() {} };
    attributes = [];
    gazers: StubEl[] = [];
    moved: Record<string, string> = {};
    tagName = "g";
    id = "";
    side = "left";
    private html = "";
    get firstElementChild() {
        return this.children[0];
    }
    get lastElementChild() {
        return this.children.at(-1);
    }
    get innerHTML() {
        return this.html;
    }
    set innerHTML(html: string) {
        this.html = html;
        this.children = [];
        if (html.includes("wisp-svg")) this.children = [new StubEl(), new StubEl()];
        for (const [, name] of html.matchAll(/data-amb="(\w+)"/g)) {
            const layer = new StubEl();
            layer.dataset.amb = name;
            this.children.push(layer);
        }
        this.gazers = [
            Object.assign(new StubEl(), { dataset: { gaze: "1 1" } }),
            Object.assign(new StubEl(), { dataset: { gaze: "1 1" }, side: "right" }),
            Object.assign(new StubEl(), { dataset: { head: "1 1" } }),
        ];
    }
    setAttribute(name: string, value: string) {
        this.moved[name] = value;
    }
    append(node: StubEl) {
        this.children.push(node);
    }
    replaceChildren() {
        this.children = [];
    }
    querySelectorAll() {
        return this.gazers;
    }
    closest() {
        return this.side === "right" ? this : null;
    }
}

/** A wisp on a page whose clock, frames and timers only move when the test runs them. */
function stage(t: TestContext, options: WispOptions = {}, random = 0.5) {
    let now = 1000;
    let nextId = 1;
    let reduced = false;
    const rect = { left: 100, top: 20, width: 80, height: 40 };
    const timers = new Map<number, { fn: () => void; at: number }>();
    const frames = new Map<number, (now: number) => void>();
    const listeners = new Map<string, (event?: unknown) => void>();
    const target = {
        addEventListener: (type: string, fn: () => void) => listeners.set(type, fn),
        removeEventListener: (type: string) => listeners.delete(type),
    };
    const page = {
        ...target,
        Math: Object.assign(Object.create(Math), { random: () => random }),
        performance: { now: () => now },
        matchMedia: () => ({
            ...target,
            get matches() {
                return reduced;
            },
        }),
        ResizeObserver: class {
            observe() {}
            disconnect() {}
        },
        requestAnimationFrame: (fn: (now: number) => void) => (frames.set(nextId, fn), nextId++),
        cancelAnimationFrame: (id: number) => frames.delete(id),
        clearTimeout: (id: number) => timers.delete(id),
        window: { setTimeout: (fn: () => void, ms: number) => (timers.set(nextId, { fn, at: now + ms }), nextId++) },
        document: {
            head: new StubEl(),
            documentElement: target,
            getElementById: () => null,
            createElement: () => new StubEl(),
        },
    };
    const real = Object.fromEntries(Object.keys(page).map((key) => [key, Reflect.get(globalThis, key)]));
    Object.assign(globalThis, page);
    t.after(() => Object.assign(globalThis, real));

    const host = Object.assign(new StubEl(), { getBoundingClientRect: () => ({ ...rect }) });
    const wisp = createWisp(host as never, options);
    const [svg, ambient] = host.children;
    const tick = () => {
        now += FRAME;
        for (const [id, timer] of [...timers].filter(([, { at }]) => at <= now)) {
            timers.delete(id);
            timer.fn();
        }
        const due = [...frames.values()];
        frames.clear();
        for (const fn of due) fn(now);
    };
    const drawn = () => svg.innerHTML.replaceAll(/wisp\d+/g, "id");
    return {
        wisp,
        host,
        ambient,
        rect,
        listeners,
        drawn,
        run(ms: number) {
            const looks = new Set<string>();
            for (let at = 0; at < ms; at += FRAME) {
                tick();
                looks.add(drawn());
            }
            return looks.size;
        },
        gaze() {
            const [left, right] = svg.gazers;
            assert.equal(left.moved.transform, right.moved.transform, "both eyes settle on one fixation");
            return (left.moved.transform?.match(/-?[\d.]+/g) ?? ["0", "0"]).map(Number);
        },
        reduceMotion() {
            reduced = true;
            listeners.get("change")?.();
        },
        busy: () => timers.size + frames.size,
    };
}

test("springs settle exactly on target, even through a long stalled frame", () => {
    for (const spring of [SNAP, GLIDE])
        for (const dt of [1 / 60, 1 / 30, 0.1]) {
            const s = { x: 0, v: 0, t: 1 };
            let frames = 0;
            while (step(s, spring, dt) && frames < 120) frames++;
            assert.ok(frames < 120, `still moving after ${frames} frames of ${dt}`);
            assert.deepEqual([s.x, s.v], [1, 0]);
        }
});

test("the wisp falls asleep, costs nothing while it sleeps, and wakes to the face it had", (t) => {
    const s = stage(t);
    s.run(1000);
    const awake = s.drawn();

    s.wisp.setEmotion("asleep");
    s.run(4000);
    assert.notEqual(s.drawn(), awake);
    assert.deepEqual(
        s.ambient.children.map((layer) => [layer.dataset.amb, layer.style.opacity]),
        [["z", "1"]],
    );
    assert.equal(s.busy(), 0, "no frame or timer runs behind a sleeping face");

    s.wisp.setEmotion("neutral");
    s.run(3000);
    assert.equal(s.drawn(), awake);
    assert.equal(s.ambient.innerHTML, "");
});

test("calm snaps to the same face that motion glides to", (t) => {
    const moving = stage(t);
    moving.wisp.setEmotion("asleep", false);
    moving.run(4000);
    const calm = stage(t, { calm: true });
    calm.wisp.setEmotion("asleep", false);
    assert.ok(calm.run(200) <= 4, "one look per group of features, with nothing in between");
    assert.equal(calm.drawn(), moving.drawn());
});

test("a blink and a perk both end on the face they started from", (t) => {
    const s = stage(t, { paused: true });
    s.run(1000);
    const rest = s.drawn();
    for (const act of [s.wisp.blink, s.wisp.perk]) {
        act();
        s.run(100);
        assert.notEqual(s.drawn(), rest);
        s.run(2000);
        assert.equal(s.drawn(), rest);
    }
    s.wisp.setEmotion("asleep");
    s.run(4000);
    s.wisp.perk();
    assert.equal(s.busy(), 0, "a sleeper does not perk up");
});

test("a drowsy blink takes twice as long", (t) => {
    const s = stage(t, { paused: true });
    s.run(1000);
    s.wisp.blink();
    const awake = s.run(1000);
    s.wisp.setEmotion("drowsy", false);
    s.run(2000);
    s.wisp.blink();
    assert.ok(s.run(1000) > 1.5 * awake);
});

test("the wisp blinks on its own until it is paused", (t) => {
    const s = stage(t, {}, 0);
    s.run(1000);
    assert.ok(s.run(2500) > 1);
    s.wisp.set({ paused: true });
    s.run(1000);
    assert.equal(s.run(8000), 1);
    assert.equal(s.busy(), 0);
});

test("the eyes follow the pointer, relax once it rests, and let go when it leaves", (t) => {
    const s = stage(t, { paused: true });
    const move = (clientX: number) => s.listeners.get("pointermove")?.({ clientX, clientY: 45 });
    s.run(500);
    move(400);
    s.run(500);
    const [held] = s.gaze();
    assert.ok(held > 0);
    s.run(3000);
    assert.ok(s.gaze()[0] > 0 && s.gaze()[0] < held);

    move(400);
    s.rect.left = 1000;
    s.listeners.get("resize")?.();
    move(400);
    s.run(500);
    assert.ok(s.gaze()[0] < 0, "a moved island is measured again");

    s.listeners.get("pointerleave")?.();
    s.run(1000);
    assert.deepEqual(s.gaze(), [0, 0]);

    s.reduceMotion();
    move(400);
    s.run(500);
    assert.deepEqual(s.gaze(), [0, 0]);
});

test("the gaze holds through small moves, then jumps with the leading eye first", (t) => {
    const s = stage(t, { paused: true });
    const move = (clientX: number) => s.listeners.get("pointermove")?.({ clientX, clientY: 45 });
    const eyeX = (i: number) => Number(s.host.children[0].gazers[i].moved.transform?.match(/-?[\d.]+/)?.[0] ?? 0);
    s.run(500);
    move(200);
    s.run(500);
    const held = s.gaze()[0];
    move(204);
    s.run(500);
    assert.equal(s.gaze()[0], held, "a small move is not a new fixation");
    move(400);
    s.run(FRAME);
    assert.ok(eyeX(1) > eyeX(0), "the right eye leads a glance to the right");
    s.run(500);
    assert.ok(s.gaze()[0] > held);
});

test("a thinking wisp keeps looking around until motion is reduced", (t) => {
    const s = stage(t);
    s.wisp.setEmotion("thinking");
    s.run(1500);
    assert.ok(s.run(5000) > 20);
    s.wisp.set({ paused: true });
    s.run(1000);
    assert.equal(s.run(5000), 1);
    s.wisp.set({ paused: false });
    s.reduceMotion();
    s.run(1000);
    assert.ok(s.run(5000) <= 20, "only a blink is left");
});

test("a new resting face and the dozed mark apply to a live wisp", (t) => {
    const s = stage(t, { dozed: true });
    assert.equal(s.host.dataset.dozed, "true");
    s.run(1000);
    const before = s.drawn();
    s.wisp.set({ base: { smile: 0.4 }, dozed: false });
    s.run(1000);
    assert.notEqual(s.drawn(), before);
    assert.ok(!("dozed" in s.host.dataset));
});

test("destroy leaves nothing running or listening", (t) => {
    const s = stage(t);
    s.listeners.get("pointermove")?.({ clientX: 200, clientY: 50 });
    s.wisp.setEmotion("thinking");
    s.run(1000);
    s.wisp.perk();
    s.wisp.blink();
    s.wisp.destroy();
    assert.equal(s.busy(), 0);
    assert.equal(s.listeners.size, 0);
    assert.equal(s.host.children.length, 0);
});
