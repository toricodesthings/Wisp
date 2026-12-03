import { test } from "node:test";
import assert from "node:assert/strict";
import type { NotesBackend, SearchHit } from "../src/lib/platform/notes.ts";
import { emptyDoc, emptyIndex, type NotesIndex, type ProseDoc } from "../src/lib/modules/notes.ts";
import { NotesEngine, type NotesSnapshot } from "../src/lib/modules/notesEngine.ts";

function docOf(title: string, body = ""): ProseDoc {
    const content: ProseDoc["content"] = [
        { type: "heading", attrs: { level: 1 }, content: [{ type: "text", text: title }] },
    ];
    if (body) content.push({ type: "paragraph", content: [{ type: "text", text: body }] });
    return { type: "doc", content };
}

function makeDouble() {
    let index: NotesIndex = emptyIndex();
    const bodies = new Map<string, ProseDoc>();
    const purged: string[] = [];
    let failSave = false;
    let searchImpl: (q: string) => Promise<SearchHit[]> = async () => [];

    const backend: NotesBackend = {
        loadNotes: async () => structuredClone(index),
        readNote: async (id) => structuredClone(bodies.get(id) ?? emptyDoc()),
        saveNote: async (id, body) => {
            if (failSave) throw new Error("disk error");
            bodies.set(id, structuredClone(body));
        },
        saveIndex: async (next) => {
            index = structuredClone(next);
        },
        purgeNote: async (id) => {
            purged.push(id);
            bodies.delete(id);
        },
        searchNotes: (q) => searchImpl(q),
    };

    return {
        backend,
        bodies,
        purged,
        getIndex: () => index,
        setFailSave: (v: boolean) => {
            failSave = v;
        },
        setSearch: (fn: (q: string) => Promise<SearchHit[]>) => {
            searchImpl = fn;
        },
    };
}

test("new blank note is not saved until non-blank and is discarded on switch", async () => {
    const db = makeDouble();
    let snap!: NotesSnapshot;
    let seq = 0;
    const engine = new NotesEngine(db.backend, (s) => (snap = s), {
        newId: () => `id-${++seq}`,
    });

    await engine.load();
    assert.equal(snap.index.notes.length, 0);
    assert.equal(db.bodies.size, 0);

    // Still blank -> not saved
    engine.change(() => emptyDoc());
    await engine.flush();
    assert.equal(snap.index.notes.length, 0);
    assert.equal(db.bodies.size, 0);

    // Now type something -> promoted and saved
    engine.change(() => docOf("First note", "Hello"));
    await engine.flush();
    assert.equal(snap.index.notes.length, 1);
    assert.equal(snap.index.notes[0].title, "First note");
    assert.equal(db.bodies.size, 1);

    // Create a second blank draft, then switch back -> draft discarded
    await engine.create();
    assert.equal(snap.draft?.id, "id-2");
    await engine.open("id-1");
    assert.equal(snap.draft, null);
    assert.equal(snap.index.notes.length, 1);
    assert.equal(db.bodies.has("id-2"), false);
});

test("delete + undo restores position; delete + next action purges; duplicate inserts after original", async () => {
    const db = makeDouble();
    let snap!: NotesSnapshot;
    let seq = 0;
    const engine = new NotesEngine(db.backend, (s) => (snap = s), {
        newId: () => `id-${++seq}`,
    });

    await engine.load();
    engine.change(() => docOf("One"));
    await engine.flush();
    await engine.create();
    engine.change(() => docOf("Two"));
    await engine.flush();
    await engine.create();
    engine.change(() => docOf("Three"));
    await engine.flush();

    // Order is [Three, Two, One]
    assert.deepEqual(
        snap.index.notes.map((n) => n.title),
        ["Three", "Two", "One"],
    );

    // Delete middle ("Two"), then undo -> restored at index 1
    const twoId = snap.index.notes[1].id;
    await engine.remove(twoId);
    assert.deepEqual(
        snap.index.notes.map((n) => n.title),
        ["Three", "One"],
    );
    assert.equal(snap.toast?.kind, "undo");
    assert.equal(db.purged.length, 0);

    engine.undo();
    assert.deepEqual(
        snap.index.notes.map((n) => n.title),
        ["Three", "Two", "One"],
    );
    assert.equal(snap.toast, null);

    // Delete again, then take another action (nameInk) -> purges immediately
    await engine.remove(twoId);
    engine.nameInk("blue", "Work");
    assert.deepEqual(db.purged, [twoId]);
    assert.equal(snap.index.inks.blue, "Work");
    engine.nameInk("blue", "   ");
    assert.equal(snap.index.inks.blue, undefined);

    // Duplicate "Three" -> inserted directly after "Three", unpinned
    const threeId = snap.index.notes[0].id;
    engine.pin(threeId);
    const copyId = await engine.duplicate(threeId);
    assert.ok(copyId);
    assert.equal(snap.index.notes[1].id, copyId);
    assert.equal(snap.index.notes[1].title, "Three");
    assert.equal(snap.index.notes[1].pinned, false);
});

test("failed save keeps text in memory and retries; stale search answers are dropped", async () => {
    const db = makeDouble();
    let snap!: NotesSnapshot;
    const engine = new NotesEngine(db.backend, (s) => (snap = s), {
        newId: () => "id-1",
    });

    await engine.load();
    db.setFailSave(true);
    engine.change(() => docOf("Important", "Never lose this"));
    await new Promise((r) => setTimeout(r, 10));
    assert.equal(snap.saveStatus, "failed");

    db.setFailSave(false);
    await engine.flush();
    assert.equal(snap.saveStatus, "saved");
    assert.equal(db.bodies.has("id-1"), true);

    // Stale search answer dropped
    let resolveFirst!: (hits: SearchHit[]) => void;
    let resolveSecond!: (hits: SearchHit[]) => void;
    let call = 0;
    db.setSearch(
        () =>
            new Promise((r) => {
                call += 1;
                if (call === 1) resolveFirst = r;
                else resolveSecond = r;
            }),
    );

    engine.search("first");
    await new Promise((r) => setTimeout(r, 170));
    engine.search("second");
    await new Promise((r) => setTimeout(r, 170));

    resolveSecond([{ id: "id-1", snippet: "second hit" }]);
    await Promise.resolve();
    assert.deepEqual(snap.hits, [{ id: "id-1", snippet: "second hit" }]);

    resolveFirst([{ id: "id-1", snippet: "stale hit" }]);
    await Promise.resolve();
    assert.deepEqual(snap.hits, [{ id: "id-1", snippet: "second hit" }]);

    await engine.unmount();
});
