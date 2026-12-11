import { test } from "node:test";
import assert from "node:assert/strict";
import { move } from "../../../../src/lib/modules/order.ts";

test("move relocates an item cleanly and ignores out-of-range indices", () => {
    assert.deepEqual(move(["NVDA", "BTC", "AAPL"], 2, 0), ["AAPL", "NVDA", "BTC"]);
    assert.deepEqual(move(["NVDA", "BTC"], 0, 5), ["NVDA", "BTC"]);
});
