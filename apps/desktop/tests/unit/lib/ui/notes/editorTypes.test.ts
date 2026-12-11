import { test } from "node:test";
import assert from "node:assert/strict";
import { INITIAL_FORMAT } from "../../../../../src/lib/ui/notes/editorTypes.ts";

test("INITIAL_FORMAT starts as unformatted body text", () => {
    assert.equal(INITIAL_FORMAT.style, "body");
    assert.equal(INITIAL_FORMAT.linkHref, "");
    for (const [key, value] of Object.entries(INITIAL_FORMAT)) {
        if (key === "style" || key === "linkHref") continue;
        assert.equal(value, false, `${key} should default to false`);
    }
});
