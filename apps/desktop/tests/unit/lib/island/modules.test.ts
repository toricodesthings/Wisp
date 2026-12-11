import { test } from "node:test";
import assert from "node:assert/strict";
import { MODULE_TABS } from "../../../../src/lib/island/modules.ts";
import { MODULES } from "../../../../src/lib/settings.ts";
import { ICONS } from "../../../../src/lib/ui/icons.ts";

test("MODULE_TABS defines a label and valid icon for every module id", () => {
    assert.deepEqual(Object.keys(MODULE_TABS).sort(), [...MODULES].sort());
    for (const id of MODULES) {
        const tab = MODULE_TABS[id];
        assert.equal(tab.id, id);
        assert.ok(tab.label.length > 0);
        assert.ok(tab.icon in ICONS, `missing icon ${tab.icon}`);
    }
});
