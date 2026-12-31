import { test } from "node:test";
import assert from "node:assert/strict";
import { MODULE_TABS } from "../../../../src/lib/island/modules.ts";

test("every shelf tab opens its own page", () => {
    for (const [id, tab] of Object.entries(MODULE_TABS)) assert.equal(tab.id, id);
});
