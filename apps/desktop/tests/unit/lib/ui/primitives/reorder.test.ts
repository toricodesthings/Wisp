import { test } from "node:test";
import assert from "node:assert/strict";
import {
    gridArrowDelta,
    measureChildren,
    nearestSlot,
    startReorderDrag,
} from "../../../../../src/lib/ui/primitives/reorder.ts";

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

test("measureChildren maps child bounding rects", () => {
    const container = {
        children: [
            { getBoundingClientRect: () => ({ left: 10, top: 20, width: 30, height: 40 }) },
            { getBoundingClientRect: () => ({ left: 50, top: 20, width: 30, height: 40 }) },
        ],
    } as unknown as HTMLElement;
    assert.deepEqual(measureChildren(container), [
        { x: 10, y: 20, w: 30, h: 40 },
        { x: 50, y: 20, w: 30, h: 40 },
    ]);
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

    startReorderDrag({ event: mkEvent(2), container, startIndex: 0, onDrag: noop, onDrop: noop, onEnd: noop });
    startReorderDrag({ event: mkEvent(0), container, startIndex: -1, onDrag: noop, onDrop: noop, onEnd: noop });
    startReorderDrag({
        event: mkEvent(0),
        container: undefined,
        startIndex: 0,
        onDrag: noop,
        onDrop: noop,
        onEnd: noop,
    });
    startReorderDrag({ event: mkEvent(0, true), container, startIndex: 0, onDrag: noop, onDrop: noop, onEnd: noop });
    assert.equal(called, 0);
});

test("startReorderDrag waits for threshold, tracks nearest slot, drops on move, and cleans up", () => {
    const origAdd = globalThis.addEventListener;
    const origRemove = globalThis.removeEventListener;
    const listeners = new Map<string, (ev: PointerEvent) => void>();

    globalThis.addEventListener = ((type: string, fn: (ev: PointerEvent) => void) => {
        listeners.set(type, fn);
    }) as never;
    globalThis.removeEventListener = ((type: string) => {
        listeners.delete(type);
    }) as never;

    try {
        const container = {
            children: [
                { getBoundingClientRect: () => ({ left: 0, top: 0, width: 40, height: 40 }) },
                { getBoundingClientRect: () => ({ left: 60, top: 0, width: 40, height: 40 }) },
            ],
        } as unknown as HTMLElement;

        const drags: number[] = [];
        const drops: [number, number][] = [];
        let ends = 0;

        startReorderDrag({
            event: { button: 0, clientX: 20, clientY: 20, target: { closest: () => null } } as unknown as PointerEvent,
            container,
            startIndex: 0,
            onDrag: (s) => drags.push(s),
            onDrop: (a, b) => drops.push([a, b]),
            onEnd: () => ends++,
        });

        // Sub-threshold move does nothing
        listeners.get("pointermove")!({ clientX: 22, clientY: 20 } as PointerEvent);
        assert.deepEqual(drags, []);

        // Past threshold moves to slot 1
        listeners.get("pointermove")!({ clientX: 80, clientY: 20 } as PointerEvent);
        assert.deepEqual(drags, [1]);

        listeners.get("pointerup")!({} as PointerEvent);
        assert.deepEqual(drops, [[0, 1]]);
        assert.equal(ends, 1);
        assert.equal(listeners.size, 0);

        // Up without moving past threshold does not drop
        startReorderDrag({
            event: { button: 0, clientX: 20, clientY: 20, target: { closest: () => null } } as unknown as PointerEvent,
            container,
            startIndex: 0,
            threshold: 10,
            onDrag: (s) => drags.push(s),
            onDrop: (a, b) => drops.push([a, b]),
            onEnd: () => ends++,
        });
        listeners.get("pointercancel")!({} as PointerEvent);
        assert.equal(drops.length, 1);
        assert.equal(ends, 2);
    } finally {
        globalThis.addEventListener = origAdd;
        globalThis.removeEventListener = origRemove;
    }
});
