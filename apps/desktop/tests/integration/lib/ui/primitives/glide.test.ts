import assert from "node:assert/strict";
import { test } from "node:test";
import { effect_root, flush } from "svelte/internal/client";
import { loadSvelteModule } from "../../../../support/svelteModule.ts";

globalThis.ResizeObserver ??= class {
    observe() {}
    disconnect() {}
} as never;
globalThis.requestAnimationFrame ??= (() => 0) as never;

interface GlideInstance {
    measure(): void;
    mark: unknown;
    track(id: string): (el: object) => void;
}

test("glide settles after measuring", async () => {
    const { mod, cleanup } = await loadSvelteModule<{
        Glide: new (key: () => string, active: () => string) => GlideInstance;
    }>(new URL("../../../../../src/lib/ui/primitives/glide.svelte.ts", import.meta.url));
    try {
        let glide: GlideInstance | undefined;
        const stop = effect_root(() => {
            glide = new mod.Glide(
                () => "k",
                () => "a",
            );
            glide.track("a")({ offsetLeft: 4, offsetWidth: 40 });
        });
        assert.doesNotThrow(() => flush());
        glide!.measure();
        assert.doesNotThrow(() => flush());
        assert.deepEqual(glide!.mark, { x: 4, w: 40 });
        stop();
    } finally {
        cleanup();
    }
});
