import assert from "node:assert/strict";
import { test } from "node:test";
import { POMODORO_KEY, type PomodoroCadence, type PomodoroEvent } from "../../../../src/lib/modules/pomodoro.ts";
import { createMemoryStorage } from "../../../support/storage.ts";
import { loadSvelteModule } from "../../../support/svelteModule.ts";

interface PomodoroStore {
    status(nowMs?: number): string;
    toggle(): void;
    setCadence(c: PomodoroCadence): void;
}

test("pomodoro store saves each change and, when a phase ends, tells listeners and starts the break", async (t) => {
    const storage = createMemoryStorage();
    const real = { localStorage: globalThis.localStorage, window: globalThis.window };
    let phaseEnds = () => {};
    const window = { setTimeout: (fn: () => void) => ((phaseEnds = fn), 1) };
    Object.assign(globalThis, { localStorage: storage, window });
    t.mock.timers.enable({ apis: ["Date"], now: 1_000_000 });

    const { mod, cleanup } = await loadSvelteModule<{
        pomodoro: PomodoroStore;
        onPomodoroDone: (fn: (ev: PomodoroEvent) => void) => () => void;
    }>(new URL("../../../../src/lib/modules/pomodoro.svelte.ts", import.meta.url));
    t.after(() => {
        Object.assign(globalThis, real);
        cleanup();
    });
    const { pomodoro, onPomodoroDone } = mod;
    const saved = () => JSON.parse(storage.getItem(POMODORO_KEY) ?? "{}");
    const heard: PomodoroEvent[] = [];
    const off = onPomodoroDone((ev) => heard.push(ev));

    pomodoro.setCadence({ focusMin: 20, breakMin: 5, longMin: 15, rounds: 2 });
    pomodoro.toggle();
    assert.equal(saved().cadence.focusMin, 20);
    assert.equal(saved().endsAt, 1_000_000 + 20 * 60_000);

    t.mock.timers.setTime(saved().endsAt);
    phaseEnds();
    assert.deepEqual(
        heard.map((ev) => [ev.finished, ev.next]),
        [["focus", "shortBreak"]],
    );
    assert.equal(pomodoro.status(), "running");
    assert.equal(saved().phase, "shortBreak");

    off();
    t.mock.timers.setTime(saved().endsAt);
    phaseEnds();
    assert.equal(heard.length, 1);
    assert.equal(saved().phase, "focus");
});
