import { test } from "node:test";
import assert from "node:assert/strict";
import { arrive, leave } from "../../../../src/lib/island/appear.ts";

const node = {} as Element;

function setMotion(reduced: boolean, calm: string | undefined) {
    Object.assign(globalThis, {
        matchMedia: () => ({ matches: reduced }),
        document: { documentElement: { dataset: { calm } } },
        getComputedStyle: () => ({ opacity: "1" }),
    });
}

test("wings wait for the glass, unless motion is reduced or Calm, and leave faster than they arrive", () => {
    setMotion(false, undefined);
    assert.ok(arrive(node).delay! > 0);
    assert.ok(Number(leave(node).duration) < Number(arrive(node).duration));
    for (const [reduced, calm] of [
        [true, undefined],
        [false, "true"],
    ] as const) {
        setMotion(reduced, calm);
        assert.equal(arrive(node).delay, 0);
        assert.ok(Number(arrive(node).duration) > 0, "the fade stays");
    }
});
