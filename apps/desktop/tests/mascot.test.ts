import { test } from "node:test";
import assert from "node:assert/strict";
import { EMOTIONS, NEUTRAL, RANGES, STYLE, ambient, eyeShape, gazeFor, render, route } from "../src/lib/mascot/rig.ts";
import type { EmotionName, Param } from "../src/lib/mascot/rig.ts";
import { GLIDE, SNAP, step } from "../src/lib/mascot/wisp.ts";

const pose = (name: EmotionName) => ({ ...NEUTRAL, ...EMOTIONS[name].params });

test("every emotion stays inside the rig ranges", () => {
    for (const [name, e] of Object.entries(EMOTIONS)) {
        for (const [k, v] of Object.entries(e.params)) {
            const [lo, hi] = RANGES[k as Param];
            assert.ok(v >= lo && v <= hi, `${name}.${k} = ${v} outside [${lo}, ${hi}]`);
        }
        for (const [k, v] of (e.idle ?? []).flatMap((pose) => Object.entries(pose))) {
            const [lo, hi] = RANGES[k as Param];
            assert.ok(v >= lo && v <= hi, `${name} idle ${k} = ${v} outside [${lo}, ${hi}]`);
        }
    }
});

test("gaze saturates without overshoot and looks up less than down", () => {
    for (const [dx, dy] of [
        [5000, 0],
        [0, 5000],
        [-4000, -4000],
    ])
        assert.ok(Math.hypot(...gazeFor(dx, dy)) < 1);
    assert.ok(-gazeFor(0, -300)[1] < gazeFor(0, 300)[1] * 0.7);
    assert.deepEqual(gazeFor(0, 0), [0, 0]);
});

test("neutral draws none of the emotion layers", () => {
    const svg = render(NEUTRAL);
    for (const part of ["blush", "swirl", "ambient"]) assert.ok(!svg.includes(`data-part="${part}"`), part);
    assert.equal(ambient(NEUTRAL).html, "");
    assert.ok(!/NaN|undefined/.test(svg));
});

test("happy closes into ^ and asleep into ‿", () => {
    const mid = (name: EmotionName) => {
        const top = eyeShape(pose(name), 1).top;
        return [top[Math.floor(top.length / 2)][1], top[3][1]];
    };
    const [happyMid, happyEnd] = mid("happy"),
        [sleepMid, sleepEnd] = mid("asleep");
    assert.ok(happyMid < happyEnd, "happy arc peaks in the middle");
    assert.ok(sleepMid > sleepEnd, "sleeping line dips in the middle");
});

test("asleep shows the z's and thinking shows the dots", () => {
    assert.equal(ambient(pose("asleep")).html.match(/wisp-z/g)?.length, 3);
    assert.equal(ambient(pose("thinking")).html.match(/wisp-dot/g)?.length, 3);
    assert.ok(render(pose("confused")).includes('data-part="swirl"'));
    assert.ok(render(pose("blush")).includes('data-part="blush"'));
    assert.ok(STYLE.includes("[data-calm=true]"));
});

test("routes pass through the in-between poses", () => {
    assert.deepEqual(route("neutral", "asleep"), ["drowsy", "asleep"]);
    assert.deepEqual(route("asleep", "confused"), ["waking", "puzzled", "confused"]);
    assert.deepEqual(route("neutral", "happy"), ["content", "happy"]);
    assert.deepEqual(route("asleep", "asleep"), ["asleep"]);
    assert.deepEqual(route("thinking", "blush"), ["blush"]);
    assert.deepEqual(route("neutral", "focused"), ["focused"]);
});

test("springs settle exactly on target, even through long frames", () => {
    for (const sp of [SNAP, GLIDE]) {
        const s = { x: 0, v: 0, t: 1 };
        let frames = 0;
        while (step(s, sp, 1 / 30) && frames < 120) frames++;
        assert.ok(frames < 60, `settled in ${frames} frames`);
        assert.equal(s.x, 1);
    }
});
