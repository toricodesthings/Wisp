import { test } from "node:test";
import assert from "node:assert/strict";
import { dueForRefresh, signInFailure } from "../../../../src/lib/modules/account.ts";

const MINUTE = 60_000;

test("opening Wisp checks hourly, Profile every minute, and a visit to Mistwood always", () => {
    const base = { now: 100 * MINUTE, onProfile: false, visited: false };
    assert.equal(dueForRefresh({ ...base, checkedAt: 0 }), true);
    assert.equal(dueForRefresh({ ...base, checkedAt: 40 * MINUTE }), false);
    assert.equal(dueForRefresh({ ...base, checkedAt: 39 * MINUTE }), true);
    assert.equal(dueForRefresh({ ...base, checkedAt: 99 * MINUTE, onProfile: true }), false);
    assert.equal(dueForRefresh({ ...base, checkedAt: 98 * MINUTE, onProfile: true }), true);
    assert.equal(dueForRefresh({ ...base, checkedAt: 100 * MINUTE, visited: true }), true);
});

test("a failed sign-in gets one sentence, and cancelling gets none", () => {
    assert.equal(signInFailure("cancelled"), null);
    assert.match(signInFailure("access_denied") ?? "", /didn't allow/);
    assert.match(signInFailure("timed out") ?? "", /too long/);
    assert.match(signInFailure("ports busy") ?? "", /47831/);
    assert.match(signInFailure("not set up") ?? "", /can't sign in/);
    assert.match(signInFailure(new Error("dns")) ?? "", /connection/);
});
