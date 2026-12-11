import assert from "node:assert/strict";
import { test } from "node:test";
import { flush } from "svelte/internal/client";
import { loadSvelteModule } from "../../../../support/svelteModule.ts";

interface HoverPlateInstance {
    plate: { x: number; y: number; w: number; h: number };
    show: boolean;
    glide: boolean;
    enter(e: {
        currentTarget: { offsetLeft: number; offsetTop: number; offsetWidth: number; offsetHeight: number };
    }): void;
    leave(): void;
}

test("HoverPlate fades in on first enter, enables glide on next frame, slides between siblings, and resets on leave", async () => {
    const origRaf = globalThis.requestAnimationFrame;
    const rafs: FrameRequestCallback[] = [];
    globalThis.requestAnimationFrame = ((fn: FrameRequestCallback) => {
        rafs.push(fn);
        return rafs.length;
    }) as never;

    const { mod, cleanup } = await loadSvelteModule<{
        HoverPlate: new () => HoverPlateInstance;
    }>(new URL("../../../../../src/lib/ui/primitives/hover.svelte.ts", import.meta.url));

    try {
        const hp = new mod.HoverPlate();
        assert.equal(hp.show, false);
        assert.equal(hp.glide, false);

        hp.enter({ currentTarget: { offsetLeft: 10, offsetTop: 4, offsetWidth: 50, offsetHeight: 28 } });
        flush();
        assert.equal(hp.show, true);
        assert.equal(hp.glide, false);
        assert.deepEqual(hp.plate, { x: 10, y: 4, w: 50, h: 28 });

        rafs.shift()?.(16);
        flush();
        assert.equal(hp.glide, true);

        // Second enter while already shown slides immediately without re-queuing rAF
        hp.enter({ currentTarget: { offsetLeft: 70, offsetTop: 4, offsetWidth: 60, offsetHeight: 28 } });
        flush();
        assert.deepEqual(hp.plate, { x: 70, y: 4, w: 60, h: 28 });
        assert.equal(rafs.length, 0);

        hp.leave();
        flush();
        assert.equal(hp.show, false);
        assert.equal(hp.glide, false);
    } finally {
        globalThis.requestAnimationFrame = origRaf;
        cleanup();
    }
});
