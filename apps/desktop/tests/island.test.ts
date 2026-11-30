import { test } from "node:test";
import assert from "node:assert/strict";
import { next, pagesFor } from "../src/lib/island/state.ts";

test("hover and leave only move between rest and peek", () => {
    assert.equal(next("rest", "hover"), "peek");
    assert.equal(next("peek", "leave"), "rest");
    assert.equal(next("glance", "hover"), "glance");
    assert.equal(next("open", "hover"), "open");
    assert.equal(next("open", "leave"), "open");
    assert.equal(next("glance", "leave"), "glance");
});

test("toggle opens from any non-open state and closes from open", () => {
    assert.equal(next("rest", "toggle"), "open");
    assert.equal(next("peek", "toggle"), "open");
    assert.equal(next("glance", "toggle"), "open");
    assert.equal(next("open", "toggle"), "rest");
});

test("glance starts only from rest and glanceEnd returns only from glance", () => {
    assert.equal(next("rest", "glance"), "glance");
    assert.equal(next("peek", "glance"), "peek");
    assert.equal(next("open", "glance"), "open");
    assert.equal(next("glance", "glanceEnd"), "rest");
    assert.equal(next("open", "glanceEnd"), "open");
    assert.equal(next("peek", "glanceEnd"), "peek");
    assert.equal(next("rest", "glanceEnd"), "rest");
});

test("close always returns to rest", () => {
    assert.equal(next("open", "close"), "rest");
    assert.equal(next("peek", "close"), "rest");
    assert.equal(next("glance", "close"), "rest");
    assert.equal(next("rest", "close"), "rest");
});

test("pagesFor includes Weather with a location, Music and Finance in the horizon layout only", () => {
    assert.deepEqual(pagesFor(true, "horizon"), ["home", "clock", "weather", "music", "finance"]);
    assert.deepEqual(pagesFor(false, "horizon"), ["home", "clock", "music", "finance"]);
    assert.deepEqual(pagesFor(true, "vertical"), ["home", "clock"]);
});
