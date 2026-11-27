import { test } from "node:test";
import assert from "node:assert/strict";
import { NOTCH } from "../src/lib/island/notch.ts";
import { NEUTRAL, eyeShape } from "../src/lib/mascot/rig.ts";

const VIEW_W = 120,
    VIEW_H = 62,
    REST_EYE_MAX = 16;

test("the wisp fits the notch at Rest detail", () => {
    const scale = NOTCH.height / VIEW_H;
    const eye = eyeShape({ ...NEUTRAL, open: 1 }, 1);
    const ys = [...eye.top, ...eye.bot].map(([, y]) => y);
    assert.ok((Math.max(...ys) - Math.min(...ys)) * scale <= REST_EYE_MAX, "eye is small enough for lod rest");
    assert.ok(VIEW_W * scale <= NOTCH.width, "the rig's box fits inside the pill");
});
