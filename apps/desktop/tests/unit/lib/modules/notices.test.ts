import assert from "node:assert/strict";
import test from "node:test";
import { isFresh, letGo, onBanner, onRelease, type Banner, type Notice } from "../../../../src/lib/modules/notices.ts";

const notice = (id: number, app = "Chat", atMs = id): Notice => ({
    id,
    appId: app,
    app,
    icon: null,
    hue: null,
    title: `t${id}`,
    body: "",
    atMs,
});
const banner = (id: number, more = 0): Banner => ({
    notice: notice(id),
    buttons: [],
    reply: null,
    more,
    hold: false,
    seconds: 5,
});
const idle = { pointer: false, focus: false, reply: false };
const typing = { ...idle, reply: true };
import { ago, byApp } from "../../../../src/lib/modules/noticesCentre.ts";

test("the centre groups by app, newest app first", () => {
    const groups = byApp([notice(3, "Mail"), notice(2), notice(1, "Mail")]);
    assert.deepEqual(
        groups.map((g) => [g.app, g.items.map((n) => n.id)]),
        [
            ["Mail", [3, 1]],
            ["Chat", [2]],
        ],
    );
});

test("the dot shows only for what came since the last look", () => {
    assert.equal(isFresh([notice(1, "Chat", 100)], 99), true);
    assert.equal(isFresh([notice(1, "Chat", 100)], 100), false);
});

test("a closing banner ends the Glance unless the pointer or a reply holds it", () => {
    const shown = onBanner(null, banner(1), idle);
    assert.equal(onBanner(shown, null, idle), null);
    assert.equal(onBanner(shown, null, { ...idle, focus: true })?.ended, true);
    const held = onBanner(shown, null, { ...idle, pointer: true });
    assert.equal(held?.ended, true);
    assert.equal(onRelease(held, idle), null);
});

test("a reply being typed is not replaced by a newer notification, which shows after", () => {
    const shown = onBanner(null, banner(1), idle);
    const kept = onBanner(shown, banner(2, 1), typing);
    assert.equal(kept?.banner.notice.id, 1);
    assert.equal(kept?.banner.more, 1);
    assert.equal(onRelease(kept, typing), kept);
    assert.equal(onRelease(kept, idle)?.banner.notice.id, 2);
});

test("ages read short", () => {
    const now = 100 * 3_600_000;
    assert.deepEqual(
        [0, 4, 71, 60 * 50].map((minutes) => ago(now - minutes * 60_000, now)),
        ["now", "4 min", "1 hr", "2 d"],
    );
});

test("a banner Wisp stops showing is not left hidden and held", () => {
    const plain = { hold: false } as Banner;
    const call = { hold: true } as Banner;
    assert.equal(letGo(plain, "", false), null);
    assert.equal(letGo(plain, "", true), "close");
    assert.equal(letGo(plain, "half a reply", true), "release");
    assert.equal(letGo(call, "", false), "release");
});
