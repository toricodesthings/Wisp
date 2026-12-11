import { test } from "node:test";
import assert from "node:assert/strict";
import { alignWings } from "../../../../src/lib/island/align.ts";

test("pins figure wing baseline to anchor baseline and action wing to digit mid-height", () => {
    const ascent = 40;
    const anchorBase = 127;
    const underCenter = 151;
    const { wingTops, lineShifts } = alignWings({
        anchorBase,
        ascent,
        underCenter,
        wings: [
            { top: 0, baseTop: 32, topRowCenter: 20, lineCenter: 48, lineMarginTop: 0 },
            { top: 10, baseTop: null, topRowCenter: 30, lineCenter: 58, lineMarginTop: 2 },
        ],
    });
    assert.equal(wingTops[0] + 32, anchorBase);
    assert.equal(wingTops[0] + 48 + lineShifts[0], underCenter);
    assert.equal(wingTops[1] + (30 - 10), anchorBase - ascent / 2);
    assert.equal(wingTops[1] + (58 - 10) + (lineShifts[1] - 2), underCenter);
});
