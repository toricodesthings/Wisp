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

test("wings fade in after the glass starts and leave faster", () => {
    setMotion(false, undefined);
    assert.deepEqual([arrive(node).delay, arrive(node).duration, leave(node).duration], [60, 160, 100]);
});

test("reduced motion and Calm keep the fade but drop the wait", () => {
    for (const [reduced, calm] of [
        [true, undefined],
        [false, "true"],
    ] as const) {
        setMotion(reduced, calm);
        assert.deepEqual([arrive(node).delay, arrive(node).duration, leave(node).duration], [0, 160, 100]);
    }
});
