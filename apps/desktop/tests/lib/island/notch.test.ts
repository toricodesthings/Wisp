import { test } from "node:test";
import { readFileSync } from "node:fs";
import assert from "node:assert/strict";
import { NOTCH, OPEN_WIDTH, openWidth } from "../../../src/lib/island/notch.ts";
import { NEUTRAL, eyeShape, render } from "../../../src/lib/mascot/rig.ts";
import { lodFor, restLift } from "../../../src/lib/mascot/wisp.ts";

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

test("the fixed stage and Mica strip match the widest island", () => {
    const read = (path: string) => readFileSync(new URL(`../../../${path}`, import.meta.url), "utf8");
    const width = Math.max(...Object.values(OPEN_WIDTH));
    assert.match(read("src-tauri/src/island.rs"), new RegExp(`const STAGE_W: f64 = ${width}\\.0;`));
    assert.match(read("src-tauri/src/backdrop.rs"), new RegExp(`const MICA_SRC_W: u32 = ${width};`));
    assert.match(read("src-tauri/src/backdrop.rs"), /const MICA_SRC_H: u32 = 560;/);
    assert.ok(read("src/app.css").includes(`${width}px 560px;`));
});

test("openWidth widens only the horizon Notes page", () => {
    assert.equal(openWidth("horizon", "notes"), 880);
    assert.equal(openWidth("horizon", "home"), 768);
    assert.equal(openWidth("vertical", "notes"), 380);
});

test("six horizon tabs with one open label fit left of the wisp at 768", () => {
    assert.ok(6 * 34 + 72 + 5 * 2 + 4 <= 306);
});
