import { test } from "node:test";
import assert from "node:assert/strict";
import { flip, fold } from "../../../../src/lib/ui/motion.ts";
import { hold } from "../../../../src/lib/ui/notes/hold.ts";

function setLook(look: Record<string, string>, reduced = false) {
    Object.assign(globalThis, {
        matchMedia: () => ({ matches: reduced }),
        document: { documentElement: { dataset: {} } },
        getComputedStyle: () => ({ ...look, getPropertyValue: () => "ease-out" }),
    });
}

test("a menu closed early folds from its current look, not from full", () => {
    setLook({ opacity: "0.32", scale: "0.978" });
    const out = fold({} as Element);
    assert.equal(out.css!(1, 0), "opacity: 0.32; scale: 0.978");
    assert.equal(out.css!(0, 1), "opacity: 0; scale: 0.97");
});

test("reduced motion fades a menu without scaling it", () => {
    setLook({ opacity: "1", scale: "none" }, true);
    assert.equal(fold({} as Element).css!(0, 1), "opacity: 0; scale: 1");
});

test("a leaving Notes view pins each part where it was", () => {
    const part = { style: {} as Record<string, string> };
    const node = { dataset: {} as Record<string, string>, style: { cssText: "" }, querySelectorAll: () => [part] };
    const look = { opacity: "0.82", translate: "25px", scale: "1" };
    setLook(look);
    assert.equal(hold(node as unknown as HTMLElement).duration, 260);
    assert.deepEqual([part.style, node.dataset.leaving], [look, "true"]);
    setLook(look, true);
    assert.equal(hold(node as unknown as HTMLElement).duration, 140);
});

test("flip slides from the on-screen place, replaces a running slide, and rests when still", async () => {
    const calls: { translate: string }[][] = [];
    let cancelled = 0;
    let left = 0;
    const el = {
        getAttribute: () => "a",
        getBoundingClientRect: () => ({ left, top: 0 }),
        getAnimations: () => [{ id: "flip", cancel: () => cancelled++ }],
        animate: (frames: { translate: string }[]) => calls.push(frames),
    };
    const fresh = { ...el, getAttribute: () => "new" };
    let shown = [el];
    const box = { querySelectorAll: () => shown } as unknown as HTMLElement;
    setLook({});
    await flip(box, "id", () => {
        left = 50;
        shown = [el, fresh];
    });
    assert.deepEqual([calls.length, calls[0][0].translate, cancelled], [1, "-50px 0px", 2]);
    await flip(box, "id", () => {}, { id: "a", rect: { left: 80, top: 10 } as DOMRect });
    assert.equal(calls[1][0].translate, "30px 10px");
    setLook({}, true);
    await flip(box, "id", () => (left = 0));
    assert.equal(calls.length, 2);
});
