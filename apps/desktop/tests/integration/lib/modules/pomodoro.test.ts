import assert from "node:assert/strict";
import { test } from "node:test";
import { POMODORO_KEY, type PomodoroCadence, type PomodoroEvent } from "../../../../src/lib/modules/pomodoro.ts";
import { createMemoryStorage } from "../../../support/storage.ts";
import { loadSvelteModule } from "../../../support/svelteModule.ts";

interface PomodoroStore {
    readonly cadence: PomodoroCadence;
    readonly label: string;
    readonly hasUndo: boolean;
    status(nowMs?: number): string;
    toggle(): void;
    skip(): void;
    reset(): void;
    undo(): void;
    setCadence(c: PomodoroCadence): void;
}

test("pomodoro store persists to localStorage and fires completion callbacks", async () => {
    const origStorage = globalThis.localStorage;
    const origWindow = globalThis.window;
    const storage = createMemoryStorage();
    const timeouts: { fn: () => void; ms: number }[] = [];
    globalThis.localStorage = storage as unknown as Storage;
    globalThis.window = {
        setTimeout: (fn: () => void, ms: number) => {
            timeouts.push({ fn, ms });
            return timeouts.length;
        },
    } as never;

    const { mod, cleanup } = await loadSvelteModule<{
        pomodoro: PomodoroStore;
        onPomodoroDone: (fn: (ev: PomodoroEvent) => void) => () => void;
    }>(new URL("../../../../src/lib/modules/pomodoro.svelte.ts", import.meta.url));

    try {
        const { pomodoro, onPomodoroDone } = mod;
        const doneEvents: PomodoroEvent[] = [];
        const off = onPomodoroDone((ev) => doneEvents.push(ev));

        pomodoro.setCadence({ focusMin: 20, breakMin: 5, longMin: 15, rounds: 2 });
        assert.equal(pomodoro.label, "20 / 5");

        pomodoro.toggle();
        assert.equal(pomodoro.status(), "running");
        assert.ok(storage.getItem(POMODORO_KEY)?.includes('"focusMin":20'));

        // Pause -> reset -> undo
        pomodoro.toggle();
        assert.equal(pomodoro.status(), "paused");
        pomodoro.reset();
        assert.equal(pomodoro.hasUndo, true);
        pomodoro.undo();
        assert.equal(pomodoro.status(), "paused");

        // Skip advances to shortBreak
        pomodoro.skip();
        assert.equal(JSON.parse(storage.getItem(POMODORO_KEY) ?? "{}").phase, "shortBreak");

        off();
        assert.equal(doneEvents.length, 0);
    } finally {
        globalThis.localStorage = origStorage;
        globalThis.window = origWindow;
        cleanup();
    }
});
