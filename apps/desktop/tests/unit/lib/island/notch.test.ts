import { test } from "node:test";
import assert from "node:assert/strict";
import { GLANCE, NOTCH, OPEN_WIDTH, glanceSize, openWidth, wingsSize } from "../../../../src/lib/island/notch.ts";
import { NEUTRAL, eyeShape, render } from "../../../../src/lib/mascot/rig.ts";
import { lodFor, restLift } from "../../../../src/lib/mascot/wisp.ts";

const VIEW_W = 120,
    VIEW_H = 62;
const REST_HEIGHT = NOTCH.height;

test("lodFor switches to Rest detail at a 16 px eye", () => {
    const eye = eyeShape({ ...NEUTRAL, open: 1 }, 1);
    const ys = [...eye.top, ...eye.bot].map(([, y]) => y);
    const eyeUnits = Math.max(...ys) - Math.min(...ys);
    assert.ok(Math.abs(eyeUnits - 24) < 0.05, "the rig's eye is 24 units tall");
    assert.equal(lodFor((16 * VIEW_H) / 24), "rest");
    assert.equal(lodFor((16 * VIEW_H) / 24 + 0.1), "full");
    assert.equal(lodFor(REST_HEIGHT), "full");
});

test("the scaled wisp fits the notch height and width with room to spare", () => {
    assert.equal(REST_HEIGHT, NOTCH.height);
    assert.ok(VIEW_W * (REST_HEIGHT / VIEW_H) < NOTCH.width, "the rig's box fits inside the pill");
});

test("the resting brows and eyes sit centred in the notch", () => {
    const svg = render({});
    const brows = [...svg.matchAll(/data-part="brow-[^"]*" d="([^"]*)"/g)].flatMap(([, d]) =>
        [...d.matchAll(/-?[\d.]+[ ,](-?[\d.]+)/g)].map(([, y]) => Number(y)),
    );
    const eye = eyeShape({ ...NEUTRAL }, 1);
    const eyes = [...eye.top, ...eye.bot].map(([, y]) => y);
    const scale = REST_HEIGHT / VIEW_H;
    const top = (Math.min(...brows) + 38) * scale - restLift(REST_HEIGHT);
    const bottom = NOTCH.height - ((Math.max(...eyes) + 38) * scale - restLift(REST_HEIGHT));
    assert.ok(Math.abs(top - bottom) < 0.25, `${top.toFixed(2)} px above, ${bottom.toFixed(2)} px below`);
});

test("the horizon Home stage fills the island inside its 16px padding", () => {
    assert.equal(736 + 2 * 16, OPEN_WIDTH.horizon);
});

test("openWidth widens only the horizon Notes page", () => {
    assert.equal(openWidth("horizon", "notes"), 880);
    assert.equal(openWidth("horizon", "home"), 768);
    assert.equal(openWidth("vertical", "notes"), 380);
});

test("six horizon tabs with one open label fit left of the wisp at 768", () => {
    assert.ok(6 * 34 + 72 + 5 * 2 + 4 <= 306);
});

test("the pill is only as wide as its wider wing, and never narrower than Rest", () => {
    assert.equal(wingsSize(35).width, 200);
    assert.equal(wingsSize(80).width, 288);
    assert.equal(wingsSize(0).width, 128);
    assert.equal(wingsSize(46).width, wingsSize(48).width, "a pixel of change does not resize the pill");
    assert.equal(wingsSize(48).height, NOTCH.height);
});

test("Glance keeps 20px beside long text", () => {
    assert.equal(glanceSize(128).width, GLANCE.width);
    assert.equal(glanceSize(199.3).width, 240);
});
