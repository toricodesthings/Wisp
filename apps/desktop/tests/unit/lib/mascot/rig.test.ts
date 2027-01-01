import { test } from "node:test";
import { existsSync, readFileSync } from "node:fs";
import vm from "node:vm";
import assert from "node:assert/strict";
import {
    ACTING,
    BLINK,
    EMOTIONS,
    PARTS,
    SACCADE,
    SPRINGS,
    NEUTRAL,
    RANGES,
    STYLE,
    ambient,
    eyeShape,
    gazeFor,
    render,
    route,
} from "../../../../src/lib/mascot/rig.ts";
import type { EmotionName, Param } from "../../../../src/lib/mascot/rig.ts";
import { patchValues } from "../../../../src/lib/mascot/wisp.ts";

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
});

test("routes pass through the in-between poses", () => {
    assert.deepEqual(route("neutral", "asleep"), ["drowsy", "asleep"]);
    assert.deepEqual(route("asleep", "confused"), ["waking", "puzzled", "confused"]);
    assert.deepEqual(route("neutral", "happy"), ["content", "happy"]);
    assert.deepEqual(route("asleep", "asleep"), ["asleep"]);
    assert.deepEqual(route("thinking", "blush"), ["blush"]);
    assert.deepEqual(route("neutral", "focused"), ["focused"]);
});

const rigPath = new URL("../../../../../../developer-docs/design/mascot/final/rig.js", import.meta.url);

test("rig.ts renders byte-identically to the reference rig", { skip: !existsSync(rigPath) }, () => {
    const sandbox = {
        module: {
            exports: {} as Record<"ACTING" | "BLINK" | "PARTS" | "SACCADE" | "SPRINGS", unknown> & {
                STYLE: string;
                render: typeof render;
            },
        },
    };
    vm.runInNewContext(readFileSync(rigPath, "utf8"), sandbox);
    const ref = sandbox.module.exports;
    assert.equal(ref.STYLE, STYLE);
    for (const name of Object.keys(EMOTIONS) as EmotionName[])
        for (const mode of ["dark", "day"] as const)
            for (const lod of ["full", "rest"] as const) {
                const opts = { mode, lod };
                assert.equal(ref.render(pose(name), opts), render(pose(name), opts), `${name} ${mode} ${lod}`);
            }
    const acted = {
        ...pose("curious"),
        blinks: [0.2, 0.6],
        gazes: [
            [0.3, -0.1],
            [0.5, 0],
        ],
        headX: 0.1,
        headY: 0.2,
    } as const;
    assert.equal(ref.render(acted as never), render(acted as never), "per-eye blinks, gazes and a trailing head");
    assert.deepEqual(
        { ACTING, BLINK, PARTS, SACCADE, SPRINGS },
        JSON.parse(
            JSON.stringify({
                ACTING: ref.ACTING,
                BLINK: ref.BLINK,
                PARTS: ref.PARTS,
                SACCADE: ref.SACCADE,
                SPRINGS: ref.SPRINGS,
            }),
        ),
    );
});

const values = (markup: string) => markup.split('"').filter((_, i) => i % 2 === 1);

test("a redraw patches changed values in place and refuses a different shape", () => {
    const from = '<svg><path d="M0 0" opacity="1"/><filter id="f"/></svg>'.split('"');
    const live = ["M0 0", "1", "f"].map((value) => ({ value }));
    const [path] = live;
    assert.ok(patchValues(live, from, '<svg><path d="M1 1" opacity="1"/><filter id="f"/></svg>'.split('"')));
    assert.deepEqual(live, [{ value: "M1 1" }, { value: "1" }, { value: "f" }]);
    assert.equal(live[0], path);
    assert.ok(!patchValues(live, from, '<svg><path d="M1 1" opacity="1"/><circle id="f"/></svg>'.split('"')));
    assert.ok(!patchValues(live, from, '<svg><path d="M1 1"/><filter id="f"/></svg>'.split('"')));
    assert.ok(!patchValues([], from, from));
});

test("every face can be patched: one value per attribute, and a blink keeps the shape", () => {
    const names = Object.keys(EMOTIONS) as EmotionName[];
    const looks = names.flatMap((name) =>
        (["dark", "day"] as const).flatMap((mode) =>
            (["full", "rest"] as const).flatMap((lod) =>
                (["none", "still"] as const).map((ambient) => [name, { mode, lod, ambient }] as const),
            ),
        ),
    );
    for (const [name, opts] of looks) {
        const markup = render(pose(name), opts);
        for (const [tag] of markup.matchAll(/<\w[^>]*>/g)) {
            const attrs = Array.from(tag.matchAll(/ ([\w:-]+)="/g), ([, attr]) => attr);
            assert.equal(new Set(attrs).size, attrs.length, `${name} repeats an attribute in ${tag}`);
            assert.equal(attrs.length, values(tag).length, `${name} has an unquoted or valueless attribute in ${tag}`);
        }
        const shut = render({ ...pose(name), blink: 1 }, opts);
        const live = values(markup).map((value) => ({ value }));
        assert.ok(patchValues(live, markup.split('"'), shut.split('"')), `${name} rebuilds on a blink`);
        assert.deepEqual(
            live.map((attr) => attr.value),
            values(shut),
        );
    }
});
