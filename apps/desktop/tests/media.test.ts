import { test } from "node:test";
import assert from "node:assert/strict";
import { bottomSlot, currentPosition } from "../src/lib/modules/media.ts";

test("bottomSlot shows music when a session exists, sound before anything plays, else none", () => {
    assert.equal(bottomSlot(true, false), "music");
    assert.equal(bottomSlot(true, true), "music");
    assert.equal(bottomSlot(false, false), "sound");
    assert.equal(bottomSlot(false, true), "none");
});

test("currentPosition interpolates while playing and clamps to duration", () => {
    assert.equal(currentPosition(10_000, 120_000, 1_000, true, 6_000), 15_000);
    assert.equal(currentPosition(10_000, 120_000, 1_000, false, 6_000), 10_000);
    assert.equal(currentPosition(118_000, 120_000, 1_000, true, 10_000), 120_000);
    assert.equal(currentPosition(-500, 120_000, 1_000, false, 1_000), 0);
});
