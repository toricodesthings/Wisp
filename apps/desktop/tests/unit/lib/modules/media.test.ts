import { test } from "node:test";
import assert from "node:assert/strict";
import { bottomSlot, currentPosition, trackHash, trackTiming } from "../../../../src/lib/modules/media.ts";

test("bottomSlot shows music when a session exists, sound before anything plays, else none in vertical", () => {
    assert.equal(bottomSlot(true, false, "vertical"), "music");
    assert.equal(bottomSlot(true, true, "vertical"), "music");
    assert.equal(bottomSlot(false, false, "vertical"), "sound");
    assert.equal(bottomSlot(false, true, "vertical"), "none");
});

test("bottomSlot always keeps sound idle ribbon in horizon even after music has played", () => {
    assert.equal(bottomSlot(true, false, "horizon"), "music");
    assert.equal(bottomSlot(true, true, "horizon"), "music");
    assert.equal(bottomSlot(false, false, "horizon"), "sound");
    assert.equal(bottomSlot(false, true, "horizon"), "sound");
});

test("currentPosition interpolates while playing and clamps to duration", () => {
    assert.equal(currentPosition(10_000, 120_000, 1_000, true, 6_000), 15_000);
    assert.equal(currentPosition(10_000, 120_000, 1_000, false, 6_000), 10_000);
    assert.equal(currentPosition(118_000, 120_000, 1_000, true, 10_000), 120_000);
    assert.equal(currentPosition(-500, 120_000, 1_000, false, 1_000), 0);
});

test("trackTiming computes clamped fraction and formatted elapsed/remaining labels", () => {
    assert.deepEqual(trackTiming(102_000, 250_000), {
        frac: 102_000 / 250_000,
        elapsed: "1:42",
        length: "4:10",
        remaining: "-2:28",
    });
    assert.deepEqual(trackTiming(0, 0), {
        frac: 0,
        elapsed: "0:00",
        length: "0:00",
        remaining: "0:00",
    });
});

test("trackHash matches the backend FNV-1a 53-bit hash on trimmed ASCII-lowercased title, artist and whole seconds", () => {
    const a = trackHash("Paper Lanterns", "Aoi Mori", 250_400);
    const b = trackHash("  paper lanterns ", "AOI MORI", 250_900);
    const c = trackHash("Paper Lanterns", "Aoi Mori", 251_000);
    assert.equal(a, b);
    assert.notEqual(a, c);
    assert.equal(a, 4_334_973_913_366_800, "pinned to the same value in src-tauri/tests/media.rs");
    assert.equal(trackHash("Café ÉTÉ", " 紅蓮華", 0), 2_778_682_566_813_302);
});
