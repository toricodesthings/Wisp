import { test } from "node:test";
import assert from "node:assert/strict";
import {
    WAVE_BUCKETS,
    barPathBuckets,
    liveEnvelope,
    playheadFor,
    resolveEnvelope,
    silkWaveFromEnvelope,
    silkWaveGeometry,
} from "../../../../src/lib/modules/silkWave.ts";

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
        const g = silkWaveGeometry(peaks, obs, frac);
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
    const g = silkWaveGeometry(peaks, obs, 0.4, { mini: true });
    assert.equal(g.bars.length, 42);
    assert.equal(g.width, 248);
    assert.equal(g.height, 28);
    for (const b of g.bars) {
        assert.ok(b.h >= 2.2);
    }
});

test("silkWaveGeometry produces 43 bars in ribbon mode (224x34) with minH >= 2.2", () => {
    const peaks = filled(WAVE_BUCKETS, 160);
    const obs = filled(WAVE_BUCKETS, true);
    const g = silkWaveGeometry(peaks, obs, 0.41, { variant: "ribbon" });
    assert.equal(g.bars.length, 43);
    assert.equal(g.width, 224);
    assert.equal(g.height, 34);
    for (const b of g.bars) {
        assert.ok(b.h >= 2.2);
        assert.ok(b.x >= 0 && b.x + b.w <= g.width + 0.1);
        assert.ok(b.y >= 0 && b.y + b.h <= g.height + 0.1);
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

test("resolveEnvelope expands contrast on heavily limited tracks instead of flattening", () => {
    const peaks = Array.from({ length: WAVE_BUCKETS }, (_, i) => 205 + ((i * 17) % 51));
    const obs = filled(WAVE_BUCKETS, true);
    const env = resolveEnvelope(peaks, obs, 0.8, 78);
    const min = Math.min(...env);
    const max = Math.max(...env);
    assert.ok(max - min >= 0.4, `expected dynamic spread >= 0.4 on limited master, got ${(max - min).toFixed(3)}`);
});

test("resolveEnvelope keeps quiet intro small before drop and surges when loud drop arrives", () => {
    const introOnlyPeaks = Array.from({ length: WAVE_BUCKETS }, (_, i) => (i < 16 ? 95 : 0));
    const introOnlyObs = Array.from({ length: WAVE_BUCKETS }, (_, i) => i < 16);
    const duringIntro = resolveEnvelope(introOnlyPeaks, introOnlyObs, 15 / WAVE_BUCKETS, 78);
    assert.ok(
        Math.max(...duringIntro) <= 0.46,
        `quiet intro alone must stay low, got max ${Math.max(...duringIntro).toFixed(3)}`,
    );

    const afterDropPeaks = Array.from({ length: WAVE_BUCKETS }, (_, i) => (i < 16 ? 95 : i < 28 ? 232 : 0));
    const afterDropObs = Array.from({ length: WAVE_BUCKETS }, (_, i) => i < 28);
    const afterDrop = resolveEnvelope(afterDropPeaks, afterDropObs, 27 / WAVE_BUCKETS, 78);
    assert.ok(afterDrop[22] >= 0.9, `loud drop should reach >= 0.9, got ${afterDrop[22].toFixed(3)}`);
    assert.ok(afterDrop[2] <= 0.25, `quiet intro should stay <= 0.25 after drop, got ${afterDrop[2].toFixed(3)}`);
    assert.ok(afterDrop[22] > afterDrop[2] * 3.5);
});

test("resolveEnvelope recalibrates a heavily mastered track without extreme peaks or troughs", () => {
    const peaks = Array.from({ length: WAVE_BUCKETS }, (_, i) => 228 + ((i * 7) % 15));
    const obs = filled(WAVE_BUCKETS, true);
    const env = resolveEnvelope(peaks, obs, 1, 78);
    const spread = Math.max(...env) - Math.min(...env);
    assert.ok(spread >= 0.25, `mastered track should still move, got ${spread.toFixed(3)}`);
    assert.ok(Math.min(...env) >= 0.12 && Math.max(...env) <= 1);
});

test("the playhead never rebuilds the envelope geometry", () => {
    const env = resolveEnvelope(filled(WAVE_BUCKETS, 160), filled(WAVE_BUCKETS, true), 0.4, 78);
    const still = silkWaveFromEnvelope(env, 0, { width: 240 });
    const moved = silkWaveFromEnvelope(env, 0.73, { width: 240 });
    assert.deepEqual({ ...moved, playheadX: 0 }, { ...still, playheadX: 0 });
    assert.equal(moved.playheadX, playheadFor(0.73, 240));
    assert.equal(playheadFor(2, 240), 240);
    assert.equal(playheadFor(Number.NaN, 240), 0);
});

test("barPathBuckets collapses all bars into at most 3 valid stroke paths", () => {
    const peaks = Array.from({ length: WAVE_BUCKETS }, (_, i) => 40 + ((i * 29) % 210));
    const obs = filled(WAVE_BUCKETS, true);
    const g = silkWaveGeometry(peaks, obs, 0.5);
    const buckets = barPathBuckets(g.bars);
    assert.ok(buckets.length >= 1 && buckets.length <= 3);
    const totalSegments = buckets.reduce((sum, b) => sum + (b.d.match(/M/g)?.length ?? 0), 0);
    assert.equal(totalSegments, g.bars.length);
    for (const b of buckets) {
        assert.equal(b.w, g.bars[0].w);
        assert.ok(b.op > 0 && b.op <= 1);
    }
    assert.deepEqual(barPathBuckets([]), []);
});

test("liveEnvelope rests at 0.16 on silence and lifts center above tapered tips on active audio", () => {
    const silent = liveEnvelope([], 78);
    assert.equal(silent.length, 78);
    assert.ok(silent.every((v) => v === 0.16));

    const zero = liveEnvelope(filled(16, 0), 40);
    assert.ok(zero.every((v) => v === 0.16));

    const loud = liveEnvelope(filled(16, 230), 78);
    const center = loud[39];
    const tip = loud[0];
    assert.ok(center > 0.85, `expected live center > 0.85, got ${center}`);
    assert.ok(
        tip >= 0.16 && tip < center * 0.65,
        `expected tapered tip < center * 0.65, got tip=${tip} center=${center}`,
    );
});

test("resolveEnvelope keeps a mid-loud bucket well below a loud one", () => {
    const peaks = Array.from({ length: WAVE_BUCKETS }, (_, i) => 100 + Math.round((i / (WAVE_BUCKETS - 1)) * 100));
    const env = resolveEnvelope(peaks, filled(WAVE_BUCKETS, true), 1, WAVE_BUCKETS);
    assert.ok(env[WAVE_BUCKETS - 1] - env[Math.floor(WAVE_BUCKETS / 2)] >= 0.3);
});
