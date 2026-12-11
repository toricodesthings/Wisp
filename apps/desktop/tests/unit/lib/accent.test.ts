import { test } from "node:test";
import assert from "node:assert/strict";
import { accentFor, contrast, GROUND, MIN_CONTRAST } from "../../../src/lib/accent.ts";
import { TINTS, type TintName } from "../../../src/lib/mascot/rig.ts";

test("contrast matches WCAG for black on white", () => {
    assert.equal(Math.round(contrast("#000000", "#ffffff")), 21);
});

test("every tint's accent stays readable on the glass, and its ink on the accent, in both modes", () => {
    for (const tint of Object.keys(TINTS) as TintName[]) {
        for (const mode of ["dark", "day"] as const) {
            const { accent, ink } = accentFor(tint, mode);
            assert.ok(contrast(accent, GROUND[mode]) >= MIN_CONTRAST, `${tint}/${mode} accent ${accent}`);
            assert.ok(contrast(accent, ink) >= MIN_CONTRAST, `${tint}/${mode} ink ${ink} on ${accent}`);
        }
    }
});

test("an accent that already passes keeps the tint's own colour", () => {
    assert.equal(accentFor("lantern", "dark").accent, TINTS.lantern.dark.glow);
});

test("finance directional tokens meet WCAG AA contrast on both dark and day grounds", () => {
    assert.ok(contrast("#7dd4a8", GROUND.dark) >= MIN_CONTRAST, "dark --fin-up");
    assert.ok(contrast("#e88b88", GROUND.dark) >= MIN_CONTRAST, "dark --fin-down");
    assert.ok(contrast("#157a4e", GROUND.day) >= MIN_CONTRAST, "day --fin-up");
    assert.ok(contrast("#b83c38", GROUND.day) >= MIN_CONTRAST, "day --fin-down");
});

test("the grounds are neutral grey", () => {
    for (const hex of Object.values(GROUND))
        assert.ok(hex.slice(1, 3) === hex.slice(3, 5) && hex.slice(3, 5) === hex.slice(5, 7), hex);
});
