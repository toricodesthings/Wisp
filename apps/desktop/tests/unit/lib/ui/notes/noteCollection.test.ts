import { test } from "node:test";
import assert from "node:assert/strict";
import { handleNoteKey } from "../../../../../src/lib/ui/notes/noteCollection.ts";
import type { NoteMeta } from "../../../../../src/lib/modules/notes.ts";

const makeNote = (id: string): NoteMeta => ({
    id,
    title: id,
    snippet: "",
    ink: "none",
    pinned: false,
    created: 0,
    updated: 0,
});

const notes = [makeNote("a"), makeNote("b"), makeNote("c")];

function runKey(key: string, opts: { altKey?: boolean; cols?: number; index?: number; note?: NoteMeta } = {}) {
    let prevented = false;
    let focused = "";
    const opened: string[] = [];
    const moved: [string, number][] = [];
    const deleted: string[] = [];
    const container = {
        querySelector: (sel: string) => ({
            focus: () => {
                focused = sel;
            },
        }),
    } as unknown as HTMLElement;

    handleNoteKey({
        event: { key, altKey: Boolean(opts.altKey), preventDefault: () => (prevented = true) } as KeyboardEvent,
        note: opts.note ?? notes[opts.index ?? 0],
        index: opts.index ?? 0,
        cols: opts.cols ?? 1,
        displayed: notes,
        allNotes: notes,
        container,
        onopen: (id) => opened.push(id),
        onmove: (id, to) => moved.push([id, to]),
        ondelete: (id) => deleted.push(id),
    });
    return { prevented, focused, opened, moved, deleted };
}

test("handleNoteKey moves focus in list (wrapping) and grid (clamping) modes", () => {
    const wrap = runKey("ArrowUp", { cols: 1, index: 0 });
    assert.equal(wrap.prevented, true);
    assert.equal(wrap.focused, '[data-note-id="c"]');

    const clamp = runKey("ArrowLeft", { cols: 2, index: 0 });
    assert.equal(clamp.focused, '[data-note-id="a"]');

    const right = runKey("ArrowRight", { cols: 2, index: 0 });
    assert.equal(right.focused, '[data-note-id="b"]');
});

test("handleNoteKey reorders with Alt+Arrow, opens on Enter/Space, deletes on Delete", () => {
    const mv = runKey("ArrowDown", { cols: 1, index: 0, altKey: true });
    assert.deepEqual(mv.moved, [["a", 1]]);

    const missing = runKey("ArrowDown", { cols: 1, index: 0, altKey: true, note: makeNote("ghost") });
    assert.deepEqual(missing.moved, []);

    assert.deepEqual(runKey("Enter").opened, ["a"]);
    assert.deepEqual(runKey(" ", { cols: 2 }).opened, ["a"]);
    assert.deepEqual(runKey(" ", { cols: 1 }).opened, []);
    assert.deepEqual(runKey("Delete").deleted, ["a"]);
    assert.equal(runKey("Escape").prevented, false);
});
