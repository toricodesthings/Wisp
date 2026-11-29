import { test } from "node:test";
import assert from "node:assert/strict";
import { WAVE_BUCKETS, resolveEnvelope, silkWaveGeometry } from "../src/lib/modules/silkWave.ts";

const filled = <T>(length: number, value: T): T[] => Array.from({ length }, () => value);

test("silkWaveGeometry keeps coordinates finite and inside bounds for empty, partial, and full envelopes", () => {
    const emptyPeaks = filled(WAVE_BUCKETS, 0);
    const emptyObs = filled(WAVE_BUCKETS, false);

    const partialPeaks = emptyPeaks.map((_, i) => (i < 30 ? 80 + ((i * 19) % 150) : 0));
    const partialObs = emptyObs.map((_, i) => i < 30);

    const fullPeaks = emptyPeaks.map((_, i) => 40 + ((i * 29) % 210));
    const fullObs = emptyObs.map(() => true);

    for (const [peaks, obs, frac] of [
        [emptyPeaks, emptyObs, 0],
        [partialPeaks, partialObs, 0.38],
        [fullPeaks, fullObs, 0.72],
    ] as const) {
        const g = silkWaveGeometry(peaks, obs, filled(16, 180), true, frac);
        assert.equal(g.bars.length, 78);
        assert.ok(Number.isFinite(g.playheadX) && g.playheadX >= 0 && g.playheadX <= g.width);
        for (const b of g.bars) {
            assert.ok(Number.isFinite(b.x) && b.x >= 0 && b.x + b.w <= g.width + 0.1);
            assert.ok(Number.isFinite(b.y) && b.y >= 0 && b.y + b.h <= g.height + 0.1);
            assert.ok(b.h >= 3.4);
        }
    }
});

test("silkWaveGeometry produces 42 bars in mini mode with minH >= 2.2", () => {
    const peaks = filled(WAVE_BUCKETS, 160);
    const obs = filled(WAVE_BUCKETS, true);
    const g = silkWaveGeometry(peaks, obs, filled(16, 100), false, 0.4, { mini: true });
    assert.equal(g.bars.length, 42);
    assert.equal(g.width, 248);
    assert.equal(g.height, 28);
    for (const b of g.bars) {
        assert.ok(b.h >= 2.2);
    }
});

test("resolveEnvelope keeps unobserved tail at or below 0.26 when playhead is at 0", () => {
    const peaks = filled(WAVE_BUCKETS, 0);
    const obs = filled(WAVE_BUCKETS, false);
    const env = resolveEnvelope(peaks, obs, 0, 44);
    assert.equal(env.length, 44);
    for (const v of env) {
        assert.ok(v <= 0.26, `expected unobserved tail <= 0.26, got ${v}`);
    }
});
