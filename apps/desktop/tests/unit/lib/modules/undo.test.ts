import { test } from "node:test";
import assert from "node:assert/strict";
import { undoTimer } from "../../../../src/lib/modules/undo.ts";

test("undoTimer schedules expiry, replaces pending timer, and cancels on undefined", () => {
    const origWindow = globalThis.window;
    const origClear = globalThis.clearTimeout;
    const scheduled: { id: number; fn: () => void; ms: number }[] = [];
    const cleared: number[] = [];
    let nextId = 1;

    globalThis.window = {
        setTimeout: (fn: () => void, ms: number) => {
            const id = nextId++;
            scheduled.push({ id, fn, ms });
            return id;
        },
    } as never;
    globalThis.clearTimeout = ((id: number) => {
        cleared.push(id);
    }) as never;

    try {
        let expired = 0;
        const arm = undoTimer(() => {
            expired++;
        });
        arm(Date.now() + 500);
        assert.equal(scheduled.length, 1);
        assert.ok(scheduled[0].ms >= 400);

        arm(Date.now() - 100);
        assert.equal(cleared.at(-1), 1);
        assert.equal(scheduled[1].ms, 10);

        arm(undefined);
        assert.equal(cleared.at(-1), 2);
        assert.equal(scheduled.length, 2);

        scheduled[1].fn();
        assert.equal(expired, 1);
    } finally {
        globalThis.window = origWindow;
        globalThis.clearTimeout = origClear;
    }
});
