import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const css = readFileSync(new URL("../../src/app.css", import.meta.url), "utf8");
const curve = (name: string) =>
    css
        .match(new RegExp(`--ease-${name}: linear\\(([^)]*)\\)`))![1]
        .split(",")
        .map(Number);

test("the island springs run from 0 to 1", () => {
    for (const name of ["unfold", "fold"]) {
        const points = curve(name);
        assert.equal(points[0], 0);
        assert.equal(points.at(-1), 1);
    }
});

test("unfolding visibly springs past its size, and folding barely does", () => {
    const unfold = Math.max(...curve("unfold"));
    assert.ok(unfold > 1.015 && unfold < 1.04, "a visible bounce that never turns rubbery");
    assert.ok(Math.max(...curve("fold")) < 1.02);
});
