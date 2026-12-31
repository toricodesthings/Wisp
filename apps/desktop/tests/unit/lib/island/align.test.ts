import { test } from "node:test";
import assert from "node:assert/strict";
import { alignShelf, alignWings } from "../../../../src/lib/island/align.ts";

test("pins figure wing baseline to anchor baseline and action wing to digit mid-height", () => {
    const { wingTops, lineShifts } = alignWings({
        anchorBase: 60,
        ascent: 44,
        underCenter: 86,
        wings: [
            { top: 10, baseTop: 46, topRowCenter: 32, lineCenter: 64, lineMarginTop: 8 },
            { top: 10, baseTop: null, topRowCenter: 26, lineCenter: 50, lineMarginTop: 8 },
            { top: 10, baseTop: null, topRowCenter: 26, lineCenter: null, lineMarginTop: 6 },
        ],
    });
    assert.equal(wingTops[0], 24);
    assert.equal(wingTops[1], 22);
    assert.equal(wingTops[2], 22);
    assert.equal(lineShifts[0], 16);
    assert.equal(lineShifts[1], 32);
    assert.equal(lineShifts[2], 6);
});

function makeEl(rect: { top: number; bottom: number }, children: Record<string, unknown> = {}) {
    return {
        style: { top: "", marginTop: "" },
        dataset: { layout: "horizon" } as Record<string, string>,
        getBoundingClientRect: () => rect,
        querySelector: (sel: string) => children[sel] ?? null,
        querySelectorAll: (sel: string) => (children[sel] as unknown[]) ?? [],
    };
}

test("alignShelf aligns horizon wings, skips non-horizon or missing anchors, and cleans up", async () => {
    const origDoc = globalThis.document;
    const origStyle = globalThis.getComputedStyle;
    const origRO = globalThis.ResizeObserver;
    const origMO = globalThis.MutationObserver;
    let roDisconnected = false;
    let moDisconnected = false;
    let measuredAscent = 40;

    globalThis.ResizeObserver = class {
        observe() {}
        disconnect() {
            roDisconnected = true;
        }
    } as never;
    globalThis.MutationObserver = class {
        observe() {}
        disconnect() {
            moDisconnected = true;
        }
    } as never;
    globalThis.getComputedStyle = ((el: { _marginTop?: string }) => ({
        fontSize: "50px",
        fontWeight: "600",
        fontFamily: "Outfit",
        marginTop: el._marginTop ?? "8px",
    })) as never;
    globalThis.document = {
        fonts: { ready: Promise.resolve() },
        createElement: () => ({
            getContext: () =>
                measuredAscent >= 0
                    ? { font: "", measureText: () => ({ actualBoundingBoxAscent: measuredAscent }) }
                    : null,
        }),
    } as never;

    try {
        const line1 = { ...makeEl({ top: 70, bottom: 78 }), _marginTop: "4px" };
        const wing1 = makeEl(
            { top: 20, bottom: 80 },
            { ".base": makeEl({ top: 50, bottom: 50 }), ".w-top": makeEl({ top: 24, bottom: 44 }), ".w-line": line1 },
        );
        const wing2 = makeEl({ top: 20, bottom: 80 }, {});
        const base = makeEl({ top: 60, bottom: 60 });
        const anchor = makeEl({ top: 20, bottom: 60 }, { ".base": base });
        const under = makeEl({ top: 82, bottom: 90 });
        const root = makeEl(
            { top: 10, bottom: 110 },
            { "[data-anchor]": anchor, ".under": under, ".wing": [wing1, wing2] },
        );

        const stop = alignShelf(root as never);
        assert.equal(wing1.style.top, "20px");
        assert.equal(line1.style.marginTop, "6px");
        assert.equal(wing2.style.top, "30px");

        const untouched = makeEl({ top: 20, bottom: 80 });
        const compact = makeEl(
            { top: 10, bottom: 110 },
            { "[data-anchor]": anchor, ".under": under, ".wing": [untouched] },
        );
        compact.dataset.layout = "vertical";
        alignShelf(compact as never)();
        assert.equal(untouched.style.top, "");
        alignShelf(makeEl({ top: 0, bottom: 100 }) as never)();

        for (const unmeasurable of [-1, 0]) {
            measuredAscent = unmeasurable;
            alignShelf(root as never)();
            assert.equal(wing2.style.top, "32px", "falls back to 0.72 of the font size");
        }

        stop();
        assert.equal(roDisconnected, true);
        assert.equal(moDisconnected, true);
        await Promise.resolve();
    } finally {
        globalThis.document = origDoc;
        globalThis.getComputedStyle = origStyle;
        globalThis.ResizeObserver = origRO;
        globalThis.MutationObserver = origMO;
    }
});
