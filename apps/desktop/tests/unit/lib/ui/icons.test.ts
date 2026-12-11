import { test } from "node:test";
import assert from "node:assert/strict";
import { ICONS } from "../../../../src/lib/ui/icons.ts";

test("ICONS maps every icon name to a non-empty SVG path string", () => {
    const entries = Object.entries(ICONS);
    assert.ok(entries.length >= 40);
    for (const [name, svg] of entries) {
        assert.equal(typeof svg, "string", name);
        assert.ok(svg.includes("<"), `${name} should contain SVG markup`);
    }
});
