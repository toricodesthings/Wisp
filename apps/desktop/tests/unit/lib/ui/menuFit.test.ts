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
