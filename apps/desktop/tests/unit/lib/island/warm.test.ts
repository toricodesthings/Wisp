import { test } from "node:test";
import assert from "node:assert/strict";
import { warmKey } from "../../../../src/lib/island/warm.ts";

test("warmKey is a unique symbol for page pre-warming context", () => {
    assert.equal(typeof warmKey, "symbol");
    assert.equal(warmKey.description, "warm-page");
});
