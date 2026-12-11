import { test } from "node:test";
import assert from "node:assert/strict";
import { HZ, chartGeometry, monotone, pct, ramp, veilLabelY } from "../../../../src/lib/modules/sky.ts";
import type { Hour } from "../../../../src/lib/modules/weather.ts";

const hour = (i: number, temp: number, precip = 0): Hour => ({
    time: new Date(Date.UTC(2026, 10, 27, i)).toISOString(),
    temp,
    code: precip ? 61 : 0,
    precip,
    phase: precip ? "rain" : null,
    night: false,
    sunrise: false,
});
const hours = (temps: number[], precip: number[] = []) => temps.map((t, i) => hour(i, t, precip[i] ?? 0));

function ys(path: string): number[] {
    return [...path.matchAll(/(-?[\d.]+),(-?[\d.]+)/g)].map((m) => Number(m[2]));
}

test("the spline never leaves the range of its samples", () => {
    const pts = [0, 1, 5, 5.2, 0, 9, 9, 2].map((v, i): [number, number] => [i * 10, v]);
    const path = monotone(pts);
    assert.ok(Math.min(...ys(path)) >= 0 && Math.max(...ys(path)) <= 9);
});

test("a flat run stays flat", () => {
    const path = monotone([0, 1, 2, 3].map((i): [number, number] => [i * 10, 4]));
    assert.ok(ys(path).every((v) => v === 4));
});

test("the veil is empty when every hour is under 30%", () => {
    const g = chartGeometry(hours(Array(24).fill(3), Array(24).fill(29)), []);
    assert.equal(g.veil, "");
    assert.equal(g.peak, null);
});

test("the peak label sits under the line and above the horizon", () => {
    const temps = Array.from({ length: 24 }, (_, i) => 10 - (i % 12));
    const g = chartGeometry(
        hours(
            temps,
            temps.map((_, i) => (i < 6 ? 80 - i * 5 : 0)),
        ),
        [],
    );
    assert.ok(g.peak);
    assert.ok(g.peak.y >= g.y(temps[g.peak.i]) + 18 && g.peak.y <= HZ - 6);
    assert.equal(veilLabelY(HZ + 100, 0), HZ - 6);
    assert.equal(g.peak.pct, 80);
});

test("sun marks are placed by their hour and only inside the window", () => {
    const g = chartGeometry(hours(Array(24).fill(1)), [
        { kind: "sunset", at: Date.UTC(2026, 10, 27, 3), label: "a" },
        { kind: "sunrise", at: Date.UTC(2026, 10, 29, 3), label: "b" },
    ]);
    assert.deepEqual(g.sunMarks, [{ kind: "sunset", x: g.x(3), label: "a", side: "right" }]);
});

test("the ramp clamps outside the week range", () => {
    assert.equal(ramp(-50, 0, 10, "dark"), ramp(0, 0, 10, "dark"));
    assert.equal(ramp(50, 0, 10, "day"), ramp(10, 0, 10, "day"));
    assert.equal(pct(5, 0, 10), 50);
    assert.equal(pct(5, 5, 5), 0);
});

test("a sun label near the right edge flips to the left of its icon", () => {
    const g = chartGeometry(hours(Array(24).fill(1)), [
        { kind: "sunset", at: Date.UTC(2026, 10, 27, 22), label: "4:22 pm" },
    ]);
    assert.equal(g.sunMarks[0].side, "left");
});
