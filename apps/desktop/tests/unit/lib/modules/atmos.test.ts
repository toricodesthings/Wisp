import { test } from "node:test";
import assert from "node:assert/strict";
import { TILE, planes, seeded } from "../../../../src/lib/modules/atmos.ts";

const svg = (tile: string) => decodeURIComponent(tile.slice('url("data:image/svg+xml,'.length, -2));
const numbers = (s: string) => [...s.matchAll(/-?\d+(?:\.\d+)?/g)].map((m) => Number(m[0]));

test("the same input gives byte-identical tiles", () => {
    assert.deepEqual(planes("snow", "moderate"), planes("snow", "moderate"));
    const a = seeded(7);
    const b = seeded(7);
    assert.equal(a(), b());
});

test("each kind has its own depth planes", () => {
    assert.equal(planes("rain", "moderate").length, 2);
    assert.equal(planes("freezing", "moderate").length, 2);
    assert.equal(planes("snow", "moderate").length, 3);
    assert.equal(planes("fog", "moderate").length, 2);
});

test("heavy has more particles than light", () => {
    const count = (s: "light" | "heavy") => (svg(planes("rain", s)[0].tile).match(/<rect x=/g) ?? []).length;
    assert.ok(count("heavy") > count("light"));
});

test("every particle sits fully inside its tile", () => {
    for (const kind of ["rain", "freezing", "snow"] as const) {
        for (const plane of planes(kind, "heavy")) {
            const body = svg(plane.tile);
            for (const [, x, w] of body.matchAll(/<rect x="([\d.]+)" y="[\d.]+" width="([\d.]+)"/g)) {
                assert.ok(Number(x) >= 0 && Number(x) + Number(w) <= TILE);
            }
            for (const [, y, h] of body.matchAll(/<rect x="[\d.]+" y="([\d.]+)" width="[\d.]+" height="([\d.]+)"/g)) {
                assert.ok(Number(y) >= 0 && Number(y) + Number(h) <= TILE);
            }
            for (const [, d] of body.matchAll(/<path d="([^"]+)"/g)) {
                assert.ok(
                    numbers(d).every((n) => n >= 0 && n <= TILE),
                    d,
                );
            }
            for (const [, cx, cy, r] of body.matchAll(/<circle cx="([\d.]+)" cy="([\d.]+)" r="([\d.]+)"/g)) {
                assert.ok(Number(cx) - Number(r) >= 0 && Number(cx) + Number(r) <= TILE);
                assert.ok(Number(cy) - Number(r) >= 0 && Number(cy) + Number(r) <= TILE);
            }
        }
    }
});

test("fog tiles are two tiles wide and every bank repeats at ±440", () => {
    for (const plane of planes("fog", "moderate")) {
        assert.equal(plane.width, 440);
        const cx = [...svg(plane.tile).matchAll(/<ellipse cx="(-?\d+)"/g)].map((m) => Number(m[1]));
        assert.equal(cx.length, 9);
        for (let i = 0; i < cx.length; i += 3) {
            assert.equal(cx[i + 1], cx[i] - 440);
            assert.equal(cx[i + 2], cx[i] + 440);
        }
    }
});
