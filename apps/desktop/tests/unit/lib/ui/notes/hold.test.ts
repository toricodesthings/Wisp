import { test } from "node:test";
import assert from "node:assert/strict";
import { hold } from "../../../../../src/lib/ui/notes/hold.ts";

const look = { opacity: "0.82", translate: "25px", scale: "1" };

function leave(reduced: boolean, calm: string) {
    Object.assign(globalThis, {
        matchMedia: () => ({ matches: reduced }),
        document: { documentElement: { dataset: { calm } } },
        getComputedStyle: () => look,
    });
    const part = { style: {} as Record<string, string> };
    const node = {
        dataset: {} as Record<string, string>,
        style: { cssText: "color:red" },
        querySelectorAll: () => [part],
    };
    return { part, node, out: hold(node as unknown as HTMLElement) };
}

test("a leaving Notes view pins each part where it was and takes no clicks", () => {
    const { part, node, out } = leave(false, "false");
    assert.deepEqual([part.style, node.dataset.leaving], [look, "true"]);
    assert.ok(node.style.cssText.startsWith("color:red") && node.style.cssText.includes("pointer-events:none"));
    assert.equal(out.css!(0.5, 0.5), "opacity:0.25");
});

test("reduced motion and Calm shorten the fade", () => {
    const full = Number(leave(false, "false").out.duration);
    assert.ok(Number(leave(true, "false").out.duration) < full);
    assert.ok(Number(leave(false, "true").out.duration) < full);
});
