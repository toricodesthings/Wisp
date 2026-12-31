import { test } from "node:test";
import assert from "node:assert/strict";
import { GLYPHS } from "../../../../src/lib/ui/glyphs.ts";

test("each glyph keeps its own silhouette, so colour is never the only difference", () => {
    const shape = (svg: string) => svg.replaceAll(/var\([^)]*\)|url\([^)]*\)/g, "");
    assert.equal(new Set(Object.values(GLYPHS).map(shape)).size, Object.keys(GLYPHS).length);
});
