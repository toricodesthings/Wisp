import { test } from "node:test";
import assert from "node:assert/strict";
import { bottomSlot } from "../src/lib/modules/media.ts";

test("bottomSlot shows music when a session exists, sound before anything plays, else none", () => {
    assert.equal(bottomSlot(true, false), "music");
    assert.equal(bottomSlot(true, true), "music");
    assert.equal(bottomSlot(false, false), "sound");
    assert.equal(bottomSlot(false, true), "none");
});
