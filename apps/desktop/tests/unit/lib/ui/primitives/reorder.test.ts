import { test } from "node:test";
import assert from "node:assert/strict";
import { gridArrowDelta, nearestSlot, startReorderDrag } from "../../../../../src/lib/ui/primitives/reorder.ts";

test("nearestSlot picks the closest rect centre and preserves current when empty", () => {
    assert.equal(nearestSlot({ x: 10, y: 10 }, [], 2), 2);
    const rects = [
        { x: 0, y: 0, w: 40, h: 40 },
        { x: 50, y: 0, w: 40, h: 40 },
        { x: 100, y: 0, w: 40, h: 40 },
    ];
    assert.equal(nearestSlot({ x: 68, y: 20 }, rects, 0), 1);
    assert.equal(nearestSlot({ x: 120, y: 15 }, rects, 0), 2);
});

test("gridArrowDelta computes deltas for single-column and multi-column grids", () => {
    assert.equal(gridArrowDelta("ArrowUp", 3), -3);
    assert.equal(gridArrowDelta("ArrowDown", 3), 3);
    assert.equal(gridArrowDelta("ArrowLeft", 3), -1);
    assert.equal(gridArrowDelta("ArrowRight", 3), 1);
    assert.equal(gridArrowDelta("ArrowLeft", 1), 0);
    assert.equal(gridArrowDelta("ArrowRight", 1), 0);
    assert.equal(gridArrowDelta("Enter", 3), 0);
});

test("startReorderDrag ignores non-primary clicks, buttons, and missing containers", () => {
    let called = 0;
    const noop = () => {
        called++;
    };
    const mkEvent = (button: number, inButton = false) =>
        ({
            button,
            clientX: 10,
            clientY: 10,
            target: { closest: () => (inButton ? {} : null) },
        }) as unknown as PointerEvent;
    const container = { children: [] } as unknown as HTMLElement;

    startReorderDrag({
        event: mkEvent(2),
        container,
        attr: "id",
        startIndex: 0,
        onDrag: noop,
        onDrop: noop,
        onEnd: noop,
    });
    startReorderDrag({
        event: mkEvent(0),
        container,
        attr: "id",
        startIndex: -1,
        onDrag: noop,
        onDrop: noop,
        onEnd: noop,
    });
    startReorderDrag({
        event: mkEvent(0),
        container: undefined,
        attr: "id",
        startIndex: 0,
        onDrag: noop,
        onDrop: noop,
        onEnd: noop,
    });
    startReorderDrag({
        event: mkEvent(0, true),
        container,
        attr: "id",
        startIndex: 0,
        onDrag: noop,
        onDrop: noop,
        onEnd: noop,
    });
    assert.equal(called, 0);
});

type Card = { style: { translate: string }; getAnimations: () => []; animate: () => void };

function board() {
    const listeners = new Map<string, (ev: unknown) => void>();
    let slides = 0;
    const card = (id: string, x: number) => {
        const style = { translate: "" };
        return {
            style,
            getAttribute: () => id,
            getAnimations: () => [],
            animate: () => slides++,
            getBoundingClientRect: () => {
                const [dx = 0, dy = 0] = style.translate ? style.translate.split(" ").map(Number.parseFloat) : [];
                return { left: x + dx, top: dy, width: 40, height: 40 };
            },
        };
    };
    const cards = [card("a", 0), card("b", 60)];
    Object.assign(globalThis, {
        addEventListener: (type: string, fn: (ev: unknown) => void) => listeners.set(type, fn),
        removeEventListener: (type: string) => listeners.delete(type),
        matchMedia: () => ({ matches: false }),
        document: { documentElement: { dataset: {} } },
        getComputedStyle: () => ({ getPropertyValue: () => "ease-out" }),
    });
    const log = { drags: [] as number[], drops: [] as [number, number][], ends: 0 };
    startReorderDrag({
        event: {
            button: 0,
            clientX: 20,
            clientY: 20,
            target: { closest: () => null },
            currentTarget: cards[0],
        } as unknown as PointerEvent,
        container: { scrollTop: 0, querySelectorAll: () => cards } as unknown as HTMLElement,
        attr: "id",
        startIndex: 0,
        onDrag: (s) => log.drags.push(s),
        onDrop: (a, b) => log.drops.push([a, b]),
        onEnd: () => log.ends++,
    });
    const fire = (type: string, ev: object = {}) => listeners.get(type)?.(ev);
    return { card: cards[0] as unknown as Card, log, fire, listeners, slides: () => slides };
}

const settled = () => new Promise((done) => setTimeout(done, 5));

test("a dragged card follows the pointer, drops on the nearest slot and slides home", async () => {
    const b = board();
    b.fire("pointermove", { clientX: 22, clientY: 20 });
    assert.deepEqual([b.log.drags, b.card.style.translate], [[], ""]);

    b.fire("pointermove", { clientX: 60, clientY: 25 });
    b.fire("pointermove", { clientX: 80, clientY: 30 });
    assert.equal(b.card.style.translate, "60px 10px");
    assert.deepEqual(b.log.drags, [1, 1]);

    b.fire("pointerup");
    let swallowed = 0;
    b.fire("click", { preventDefault: () => swallowed++, stopPropagation: () => swallowed++ });
    await settled();
    assert.equal(swallowed, 2);
    assert.deepEqual([b.log.drops, b.log.ends, b.card.style.translate], [[[0, 1]], 1, ""]);
    assert.equal(b.slides(), 1);
    assert.equal(b.listeners.size, 0);
});

async function cancelWith(type: string, ev: object) {
    const b = board();
    b.fire("keydown", ev);
    b.fire("pointermove", { clientX: 80, clientY: 20 });
    b.fire(type, ev);
    await settled();
    assert.deepEqual([b.log.drops, b.log.ends, b.card.style.translate], [[], 1, ""]);
}

test("Escape puts the card back without a drop", () =>
    cancelWith("keydown", { key: "Escape", preventDefault() {}, stopPropagation() {} }));

test("a lost pointer puts the card back without a drop", () => cancelWith("pointercancel", {}));

test("a press without a move only ends", () => {
    const b = board();
    b.fire("pointerup");
    assert.deepEqual([b.log.drags, b.log.drops, b.log.ends], [[], [], 1]);
});
