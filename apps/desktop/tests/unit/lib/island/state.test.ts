import { test } from "node:test";
import assert from "node:assert/strict";
import {
    isSheet,
    keyPages,
    needsSecond,
    next,
    shownModules,
    splitNav,
    wispAction,
    type Page,
} from "../../../../src/lib/island/state.ts";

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

test("glance starts from rest or peek and glanceEnd returns only from glance", () => {
    assert.equal(next("rest", "glance"), "glance");
    assert.equal(next("peek", "glance"), "glance");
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

const ORDER = ["clock", "weather", "music", "finance", "system", "notes"] as const;

test("shownModules drops off pages, weather without a location, and non-vertical pages in vertical", () => {
    assert.deepEqual(shownModules(ORDER, [], true, "horizon"), [
        "clock",
        "weather",
        "music",
        "finance",
        "system",
        "notes",
    ]);
    assert.deepEqual(shownModules(ORDER, [], false, "horizon"), ["clock", "music", "finance", "system", "notes"]);
    assert.deepEqual(shownModules(ORDER, ["music"], true, "horizon"), [
        "clock",
        "weather",
        "finance",
        "system",
        "notes",
    ]);
    assert.deepEqual(shownModules(ORDER, [], true, "vertical"), ["clock"]);
    assert.deepEqual(shownModules(["finance", "clock", "music", "weather"], [], true, "horizon"), [
        "finance",
        "clock",
        "music",
        "weather",
    ]);
});

test("splitNav keeps everything on the bar until it overflows, then More takes the last slot", () => {
    assert.deepEqual(splitNav(["clock", "weather", "music", "finance"], 5), {
        bar: ["clock", "weather", "music", "finance"],
        more: [],
    });
    assert.deepEqual(splitNav(["clock", "weather", "music", "finance", "clock"], 5).more, []);
    assert.deepEqual(splitNav(["clock", "weather", "music", "finance", "clock", "weather"], 5), {
        bar: ["clock", "weather", "music", "finance"],
        more: ["clock", "weather"],
    });
    assert.deepEqual(splitNav(ORDER, 6), {
        bar: [...ORDER],
        more: [],
    });
});

test("keyPages puts Home first and wispAction goes Home only from another open page", () => {
    assert.deepEqual(keyPages(["finance", "clock"]), ["home", "finance", "clock"]);
    assert.equal(keyPages(ORDER)[6], "notes");
    assert.equal(wispAction("open", "home"), "toggle");
    assert.equal(wispAction("open", "clock"), "home");
    assert.equal(wispAction("open", "settings"), "home");
    assert.equal(wispAction("rest", "clock"), "toggle");
});

const idle = { timerRunning: false, pomodoroRunning: false, stopwatchRunning: false, weatherLoading: false };

test("the one-second clock runs only for a live seconds readout", () => {
    assert.equal(needsSecond(idle), false);
    for (const key of Object.keys(idle) as (keyof typeof idle)[])
        assert.equal(needsSecond({ ...idle, [key]: true }), true, key);
});

test("settings and profile are sheets, and the wisp leads home from them", () => {
    assert.deepEqual(
        ["settings", "profile", "home", "clock"].map((p) => isSheet(p as Page)),
        [true, true, false, false],
    );
    assert.equal(wispAction("open", "profile"), "home");
});
