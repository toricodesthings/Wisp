import { test } from "node:test";
import assert from "node:assert/strict";
import { arrowStep } from "../../../../../src/lib/ui/primitives/arrows.ts";

const key = (k: string) => {
    let prevented = false;
    const ev = { key: k, preventDefault: () => (prevented = true) } as unknown as KeyboardEvent;
    return { ev, wasPrevented: () => prevented };
};

test("arrowStep wraps forward and backward on arrow keys and ignores other keys", () => {
    const ids = ["a", "b", "c"] as const;
    const r = key("ArrowRight");
    assert.equal(arrowStep(r.ev, ids, "c"), "a");
    assert.equal(r.wasPrevented(), true);

    const d = key("ArrowDown");
    assert.equal(arrowStep(d.ev, ids, "a"), "b");

    const l = key("ArrowLeft");
    assert.equal(arrowStep(l.ev, ids, "a"), "c");

    const u = key("ArrowUp");
    assert.equal(arrowStep(u.ev, ids, "b"), "a");

    const other = key("Enter");
    assert.equal(arrowStep(other.ev, ids, "a"), null);
    assert.equal(other.wasPrevented(), false);
});
