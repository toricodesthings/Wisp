import { test } from "node:test";
import assert from "node:assert/strict";
import { needsSecond } from "../../src/lib/island/state.ts";

const idle = { timerRunning: false, pomodoroRunning: false, stopwatchRunning: false, weatherLoading: false };

test("the one-second clock runs only for a live seconds readout", () => {
    assert.equal(needsSecond(idle), false);
    for (const key of Object.keys(idle) as (keyof typeof idle)[])
        assert.equal(needsSecond({ ...idle, [key]: true }), true, key);
});
