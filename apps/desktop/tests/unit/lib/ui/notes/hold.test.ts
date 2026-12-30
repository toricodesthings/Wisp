import { test } from "node:test";
import assert from "node:assert/strict";
import { hold } from "../../../../../src/lib/ui/notes/hold.ts";

test("hold marks the leaving node and shortens the fade under reduced motion and Calm", () => {
    const origMatchMedia = globalThis.matchMedia;
    const origDoc = globalThis.document;
    let reduced = false;
    let calm = "false";

    globalThis.matchMedia = (() => ({ matches: reduced })) as never;
    globalThis.document = {
        documentElement: {
            dataset: {
                get calm() {
                    return calm;
                },
            },
        },
    } as never;

    try {
        const makeNode = () => ({
            dataset: {} as Record<string, string>,
            style: { cssText: "color:red" },
            querySelectorAll: () => [],
        });

        const normal = makeNode();
        const t1 = hold(normal as never);
        assert.equal(normal.dataset.leaving, "true");
        assert.ok(normal.style.cssText.includes("pointer-events:none"));
        assert.equal(t1.duration, 260);
        assert.equal(t1.css!(0.5, 0.5), "opacity:0.25");

        reduced = true;
        assert.equal(hold(makeNode() as never).duration, 140);

        reduced = false;
        calm = "true";
        assert.equal(hold(makeNode() as never).duration, 140);
    } finally {
        globalThis.matchMedia = origMatchMedia;
        globalThis.document = origDoc;
    }
});
