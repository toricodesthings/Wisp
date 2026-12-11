import assert from "node:assert/strict";
import { test } from "node:test";
import { STOPWATCH_KEY } from "../../../../src/lib/modules/stopwatch.ts";
import { createMemoryStorage } from "../../../support/storage.ts";
import { loadSvelteModule } from "../../../support/svelteModule.ts";

interface StopwatchStore {
    readonly running: boolean;
    readonly laps: number[];
    readonly hasUndo: boolean;
    elapsed(nowMs?: number): number;
    currentLap(nowMs?: number): number;
    best(): number | null;
    toggle(): void;
    start(): void;
    pause(): void;
    lap(): void;
    reset(): void;
    undo(): void;
}

test("stopwatch store persists state across start, lap, pause, reset, and undo", async () => {
    const origStorage = globalThis.localStorage;
    const origWindow = globalThis.window;
    const storage = createMemoryStorage();
    globalThis.localStorage = storage as unknown as Storage;
    globalThis.window = { setTimeout: () => 0 } as never;

    const { mod, cleanup } = await loadSvelteModule<{ stopwatch: StopwatchStore }>(
        new URL("../../../../src/lib/modules/stopwatch.svelte.ts", import.meta.url),
    );

    try {
        const { stopwatch } = mod;
        assert.equal(stopwatch.running, false);
        assert.equal(stopwatch.best(), null);

        stopwatch.toggle();
        assert.equal(stopwatch.running, true);
        stopwatch.lap();
        assert.equal(stopwatch.laps.length, 1);
        stopwatch.toggle();
        assert.equal(stopwatch.running, false);

        const saved = JSON.parse(storage.getItem(STOPWATCH_KEY) ?? "{}");
        assert.equal(saved.laps.length, 1);

        stopwatch.reset();
        assert.equal(stopwatch.laps.length, 0);
        assert.equal(stopwatch.hasUndo, true);

        stopwatch.undo();
        assert.equal(stopwatch.laps.length, 1);
        assert.equal(stopwatch.hasUndo, false);
    } finally {
        globalThis.localStorage = origStorage;
        globalThis.window = origWindow;
        cleanup();
    }
});
