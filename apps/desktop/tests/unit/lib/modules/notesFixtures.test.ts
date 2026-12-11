import { test } from "node:test";
import assert from "node:assert/strict";
import { buildSeededNotes } from "../../../../src/lib/modules/notesFixtures.ts";

test("buildSeededNotes produces a consistent index and body map for every seeded note", () => {
    const now = 1_700_000_000_000;
    const { index, bodies } = buildSeededNotes(now);
    assert.ok(index.notes.length >= 4);
    assert.ok(index.recent.length > 0);
    for (const meta of index.notes) {
        assert.ok(meta.id in bodies, `missing body for ${meta.id}`);
        assert.equal(bodies[meta.id].type, "doc");
        assert.ok(meta.title.length > 0);
        assert.ok(meta.updated <= now);
    }
    // Default timestamp branch
    const fresh = buildSeededNotes();
    assert.equal(fresh.index.notes.length, index.notes.length);
});
