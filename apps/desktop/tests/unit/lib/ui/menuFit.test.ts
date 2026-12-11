import { test } from "node:test";
import assert from "node:assert/strict";
import { fitMenu } from "../../../../src/lib/ui/menuFit.ts";

const rect = (left: number, top: number, width: number, height: number) =>
    ({ left, top, width, height, right: left + width, bottom: top + height }) as DOMRect;
const base = {
    clip: rect(0, 0, 600, 600),
    natural: { width: 236, height: 200 },
    prefer: "above" as const,
    align: "start" as const,
    gap: 10,
    inset: 8,
};

test("keeps the preferred side when the menu fits", () => {
    const r = fitMenu({ ...base, trigger: rect(100, 400, 40, 30) });
    assert.deepEqual(r, { side: "above", maxHeight: 200, shift: 0 });
});

test("flips to the roomier side when the preferred one is short", () => {
    const r = fitMenu({ ...base, trigger: rect(100, 100, 40, 30) });
    assert.equal(r.side, "below");
    assert.equal(r.maxHeight, 200);
});

test("caps height to the room when neither side fits", () => {
    const r = fitMenu({ ...base, clip: rect(0, 0, 600, 300), trigger: rect(100, 130, 40, 30) });
    assert.equal(r.side, "below");
    assert.equal(r.maxHeight, 300 - 160 - 18);
});

test("shifts an end-aligned menu back inside the left edge", () => {
    const r = fitMenu({ ...base, align: "end", trigger: rect(20, 400, 40, 30) });
    assert.equal(r.shift, 8 - (60 - 236));
});

test("shifts a start-aligned menu back inside the right edge", () => {
    const r = fitMenu({ ...base, trigger: rect(500, 400, 40, 30) });
    assert.equal(r.shift, 592 - (500 + 236));
});

test("fitMenu supports center alignment, below-to-above flip, and wider-than-clip clamping", () => {
    const clip = { left: 0, right: 200, top: 0, bottom: 200 } as DOMRect;
    const trigger = { left: 80, right: 120, top: 150, bottom: 180, width: 40, height: 30 } as DOMRect;
    const flipped = fitMenu({
        trigger,
        clip,
        natural: { width: 80, height: 100 },
        prefer: "below",
        align: "center",
        gap: 6,
        inset: 8,
    });
    assert.equal(flipped.side, "above");
    assert.equal(flipped.shift, 0);

    const wide = fitMenu({
        trigger: { left: 100, right: 110, top: 20, bottom: 40, width: 10, height: 20 } as DOMRect,
        clip,
        natural: { width: 250, height: 40 },
        prefer: "below",
        align: "start",
        gap: 4,
        inset: 8,
    });
    assert.equal(wide.side, "below");
    assert.equal(wide.shift, -92);
});
