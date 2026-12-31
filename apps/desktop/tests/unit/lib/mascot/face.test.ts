import { test } from "node:test";
import assert from "node:assert/strict";
import { FACE, faceStep, faceValue, parseFace, pose, withFace } from "../../../../src/lib/mascot/face.ts";
import { NEUTRAL, RANGES } from "../../../../src/lib/mascot/rig.ts";

test("faceValue returns override or Neutral fallback", () => {
    assert.equal(faceValue({}, "open"), NEUTRAL.open);
    assert.equal(faceValue({ open: 0.5 }, "open"), 0.5);
});

test("withFace sets non-neutral values and drops values within half a step of Neutral", () => {
    const set = withFace({ smile: 0.5 }, "open", 0.4);
    assert.deepEqual(set, { smile: 0.5, open: 0.4 });
    assert.deepEqual(withFace(set, "open", NEUTRAL.open + faceStep("open") * 0.4), { smile: 0.5 });
    assert.deepEqual(withFace({}, "headTilt", 0.1), {});
});

test("parseFace clamps known finite numbers and drops invalid inputs", () => {
    assert.deepEqual(parseFace(null), {});
    assert.deepEqual(parseFace("bad"), {});
    assert.deepEqual(
        parseFace({
            open: 99,
            smile: -99,
            unknown: 1,
            pupil: Number.NaN,
            glow: "1",
        }),
        {
            open: RANGES.open[1],
            smile: RANGES.smile[0],
        },
    );
});

test("pose layers face and explicit params over Neutral", () => {
    assert.deepEqual(pose({}), NEUTRAL);
    const p = pose({ smile: 0.4, glow: 0.8 }, { glow: 0.2 });
    assert.equal(p.smile, 0.4);
    assert.equal(p.glow, 0.2);
    assert.equal(p.open, NEUTRAL.open);
});

test("FACE offers no pose that Neutral leaves to the emotions", () => {
    const keys = new Set<string>(FACE.flatMap((g) => g.items.map((i) => i.key)));
    for (const live of ["gazeX", "gazeY", "sleep", "think", "swirl", "blush"]) {
        assert.ok(!keys.has(live), live);
    }
});
