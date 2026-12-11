import assert from "node:assert/strict";
import { test } from "node:test";
import { flush } from "svelte/internal/client";
import { DEFAULTS, SETTINGS_KEY, type Settings } from "../../../src/lib/settings.ts";
import { createMemoryStorage } from "../../support/storage.ts";
import { loadSvelteModule } from "../../support/svelteModule.ts";

test("settings store hydrates from localStorage, persists mutations, and supports reset with undo", async () => {
    const origStorage = globalThis.localStorage;
    const storage = createMemoryStorage({
        [SETTINGS_KEY]: JSON.stringify({
            layout: "vertical",
            clockFace: "analog",
            lastSpeedTest: { down: 300, up: 100, ping: 11, jitter: 1, at: 5000, where: "YYZ" },
        }),
    });
    globalThis.localStorage = storage as unknown as Storage;

    const { mod, cleanup } = await loadSvelteModule<{
        settings: Settings;
        reset: () => () => void;
    }>(new URL("../../../src/lib/settings.svelte.ts", import.meta.url));

    try {
        assert.equal(mod.settings.layout, "vertical");
        assert.equal(mod.settings.clockFace, "analog");
        assert.equal(mod.settings.lastSpeedTest?.where, "YYZ");

        mod.settings.currency = "CAD";
        flush();
        const persisted = JSON.parse(storage.getItem(SETTINGS_KEY) ?? "{}");
        assert.equal(persisted.currency, "CAD");

        // Reset restores defaults while keeping lastSpeedTest, and returns an undo callback
        const undo = mod.reset();
        flush();
        assert.equal(mod.settings.layout, DEFAULTS.layout);
        assert.equal(mod.settings.currency, DEFAULTS.currency);
        assert.equal(mod.settings.lastSpeedTest?.where, "YYZ");

        undo();
        flush();
        assert.equal(mod.settings.layout, "vertical");
        assert.equal(mod.settings.currency, "CAD");
    } finally {
        globalThis.localStorage = origStorage;
        cleanup();
    }
});
