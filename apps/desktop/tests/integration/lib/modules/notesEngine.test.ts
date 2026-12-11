import { test } from "node:test";
import assert from "node:assert/strict";
import type { NotesBackend, SearchHit } from "../../../../src/lib/platform/notes.ts";
import { emptyDoc, emptyIndex, type NotesIndex, type ProseDoc } from "../../../../src/lib/modules/notes.ts";
import { NotesEngine, type NotesSnapshot } from "../../../../src/lib/modules/notesEngine.ts";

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
    const unreadable = new Set<string>();
    const saved: Array<{ id: string; body: ProseDoc }> = [];
    const purged: string[] = [];
    let failSave = false;
    let searchImpl: (q: string) => Promise<SearchHit[]> = async () => [];

    const backend: NotesBackend = {
        loadNotes: async () => structuredClone(index),
        readNote: async (id) => {
            if (unreadable.has(id)) throw new Error("corrupt note");
            return structuredClone(bodies.get(id) ?? emptyDoc());
        },
        saveNote: async (id, body) => {
            if (failSave) throw new Error("disk error");
            const copy = structuredClone(body);
            saved.push({ id, body: copy });
            bodies.set(id, copy);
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
        unreadable,
        saved,
        purged,
        getIndex: () => index,
        setIndex: (next: NotesIndex) => {
            index = structuredClone(next);
        },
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

test("unreadable note stays closed on open, falls back to draft on first load, and aborts duplicate", async () => {
    const db = makeDouble();
    const metaA = {
        id: "id-a",
        ink: "yellow" as const,
        pinned: false,
        created: 1,
        updated: 2,
        title: "Note A",
        snippet: "Safe",
    };
    const metaBad = {
        id: "id-bad",
        ink: "blue" as const,
        pinned: false,
        created: 1,
        updated: 3,
        title: "Corrupt",
        snippet: "Real data",
    };
    db.bodies.set("id-a", docOf("Note A", "Safe"));
    db.unreadable.add("id-bad");
    db.setIndex({ v: 1, inks: {}, notes: [metaA, metaBad], recent: ["id-a"] });

    let snap!: NotesSnapshot;
    const engine = new NotesEngine(db.backend, (s) => (snap = s), { newId: () => "draft-1" });
    await engine.load();
    assert.equal(snap.openId, "id-a");
    const docBefore = structuredClone(snap.doc);

    await engine.open("id-bad");
    assert.equal(snap.openId, "id-a");
    assert.deepEqual(snap.doc, docBefore);
    assert.equal(snap.toast?.kind, "message");
    if (snap.toast?.kind === "message") assert.equal(snap.toast.text, "Couldn't open this note");

    engine.change(() => docOf("Note A", "Edited safely"));
    await engine.flush();
    assert.equal(
        db.saved.some((s) => s.id === "id-bad"),
        false,
    );

    const savedBeforeDup = db.saved.length;
    const dupId = await engine.duplicate("id-bad");
    assert.equal(dupId, null);
    assert.equal(db.saved.length, savedBeforeDup);
    assert.equal(snap.toast?.kind, "message");
    if (snap.toast?.kind === "message") assert.equal(snap.toast.text, "Couldn't duplicate this note");

    await engine.unmount();
});

test("unreadable most-recent note falls back to a fresh draft on first load", async () => {
    const db2 = makeDouble();
    const metaBad = {
        id: "id-bad",
        ink: "blue" as const,
        pinned: false,
        created: 1,
        updated: 3,
        title: "Corrupt",
        snippet: "Real data",
    };
    db2.unreadable.add("id-bad");
    db2.setIndex({ v: 1, inks: {}, notes: [metaBad], recent: ["id-bad"] });
    let snap2!: NotesSnapshot;
    const engine2 = new NotesEngine(db2.backend, (s) => (snap2 = s), { newId: () => "draft-fresh" });
    await engine2.load();
    assert.equal(snap2.draft?.id, "draft-fresh");
    assert.equal(snap2.openId, "draft-fresh");
    assert.equal(snap2.toast?.kind, "message");
    if (snap2.toast?.kind === "message") assert.equal(snap2.toast.text, "Couldn't open this note");
    assert.equal(
        db2.saved.some((s) => s.id === "id-bad"),
        false,
    );

    await engine2.unmount();
});

test("deleting the open note flushes unsaved edits and preserves them on undo", async () => {
    const db = makeDouble();
    let snap!: NotesSnapshot;
    let seq = 0;
    const engine = new NotesEngine(db.backend, (s) => (snap = s), {
        newId: () => `id-${++seq}`,
    });

    await engine.load();
    engine.change(() => docOf("Initial", "First draft"));
    await engine.flush();
    const id = snap.openId;

    const edited = docOf("Initial", "Last words before delete");
    engine.change(() => edited);
    await engine.remove(id);

    assert.equal(
        db.saved.some((s) => s.id === id && JSON.stringify(s.body) === JSON.stringify(edited)),
        true,
    );

    engine.undo();
    assert.deepEqual(engine.cachedBody(id), edited);

    await engine.unmount();
});
