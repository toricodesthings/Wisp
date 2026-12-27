import { test } from "node:test";
import assert from "node:assert/strict";
import { GLYPHS } from "../../../../src/lib/ui/glyphs.ts";

test("GLYPHS maps every weather glyph name to a non-empty SVG fragment", () => {
    const entries = Object.entries(GLYPHS);
    assert.ok(entries.length >= 10);
    for (const [name, svg] of entries) {
        assert.equal(typeof svg, "string", name);
        assert.ok(svg.includes("<"), `${name} should contain SVG markup`);
    }
});

test("each glyph keeps its own silhouette, so colour is never the only difference", () => {
    const shape = (svg: string) => svg.replaceAll(/var\([^)]*\)|url\([^)]*\)/g, "");
    assert.equal(new Set(Object.values(GLYPHS).map(shape)).size, Object.keys(GLYPHS).length);
});
