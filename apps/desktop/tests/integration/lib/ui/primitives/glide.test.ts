import assert from "node:assert/strict";
import { readFileSync, rmSync, writeFileSync } from "node:fs";
import { stripTypeScriptTypes } from "node:module";
import { test } from "node:test";
import { compileModule } from "svelte/compiler";
import { effect_root, flush } from "svelte/internal/client";

globalThis.ResizeObserver ??= class {
    observe() {}
    disconnect() {}
} as never;
globalThis.requestAnimationFrame ??= (() => 0) as never;

test("glide settles after measuring", async () => {
    const ts = readFileSync(new URL("../../../../../src/lib/ui/primitives/glide.svelte.ts", import.meta.url), "utf8");
    const out = new URL("./.glide.compiled.js", import.meta.url);
    writeFileSync(
        out,
        compileModule(stripTypeScriptTypes(ts), { generate: "client", filename: "glide.svelte.js" }).js.code,
    );
    try {
        const { Glide } = await import(out.href);
        let glide: { measure(): void; mark: unknown; track(id: string): (el: object) => void } | undefined;
        const stop = effect_root(() => {
            glide = new Glide(
                () => "k",
                () => "a",
            );
            glide!.track("a")({ offsetLeft: 4, offsetWidth: 40 });
        });
        assert.doesNotThrow(() => flush());
        glide!.measure();
        assert.doesNotThrow(() => flush());
        assert.deepEqual(glide!.mark, { x: 4, w: 40 });
        stop();
    } finally {
        rmSync(out, { force: true });
    }
});
