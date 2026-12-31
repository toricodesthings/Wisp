import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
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
    const css = readFileSync(new URL("../../../src/app.css", import.meta.url), "utf8");
    for (const token of ["--fin-up", "--fin-down"]) {
        const shades = [...css.matchAll(new RegExp(`${token}: (#[0-9a-f]{6});`, "g"))].map((m) => m[1]);
        assert.equal(shades.length, 2, `${token} has one dark and one light value`);
        assert.ok(contrast(shades[0], GROUND.dark) >= MIN_CONTRAST, `dark ${token} ${shades[0]}`);
        assert.ok(contrast(shades[1], GROUND.day) >= MIN_CONTRAST, `day ${token} ${shades[1]}`);
    }
});
