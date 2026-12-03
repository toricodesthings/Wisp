import { notesBackend } from "../platform/notes.ts";
import { settings } from "../settings.svelte.ts";
import type { Ink, NoteMeta, ProseDoc } from "./notes.ts";
import { NotesEngine, type NotesSnapshot } from "./notesEngine.ts";
import { viewOf, type NotesView } from "./notesView.ts";

export { viewOf, type NotesView };

class NotesStore {
    private engine: NotesEngine;
    snap = $state.raw<NotesSnapshot>({
        loaded: false,
        index: { v: 1, inks: {}, notes: [], recent: [] },
        openId: "",
        draft: null,
        doc: { type: "doc", content: [{ type: "heading", attrs: { level: 1 } }] },
        docVersion: 0,
        board: false,
        query: "",
        hits: [],
        inkFilter: "all",
        saveStatus: "saved",
        toast: null,
    });

    constructor() {
        this.engine = new NotesEngine(notesBackend, (next) => {
            this.snap = next;
        });
    }

    get loaded() {
        return this.snap.loaded;
    }
    get index() {
        return this.snap.index;
    }
    get openId() {
        return this.snap.openId;
    }
    get draft() {
        return this.snap.draft;
    }
    get doc() {
        return this.snap.doc;
    }
    get docVersion() {
        return this.snap.docVersion;
    }
    get query() {
        return this.snap.query;
    }
    get hits() {
        return this.snap.hits;
    }
    get inkFilter() {
        return this.snap.inkFilter;
    }
    get saveStatus() {
        return this.snap.saveStatus;
    }
    get toast() {
        return this.snap.toast;
    }
    get view(): NotesView {
        return viewOf({
            shelf: settings.notesShelf,
            count: this.snap.index.notes.length,
            board: this.snap.board,
        });
    }
    get currentMeta(): NoteMeta | null {
        if (this.snap.draft && this.snap.draft.id === this.snap.openId) return this.snap.draft;
        return this.snap.index.notes.find((n) => n.id === this.snap.openId) ?? null;
    }

    load = () => this.engine.load();
    open = (id: string) => this.engine.open(id);
    create = () => this.engine.create();
    change = (read: () => ProseDoc) => this.engine.change(read);
    flush = () => this.engine.flush();
    toggleShelf = () => {
        if (this.snap.board) {
            this.engine.setBoard(false);
            settings.notesShelf = true;
            return;
        }
        settings.notesShelf = !settings.notesShelf;
    };
    setBoard = (on: boolean) => this.engine.setBoard(on);
    setInkFilter = (ink: Ink | "all") => this.engine.setInkFilter(ink);
    setInk = (id: string, ink: Ink | null) => this.engine.setInk(id, ink);
    nameInk = (ink: Ink, name: string) => this.engine.nameInk(ink, name);
    pin = (id: string) => this.engine.pin(id);
    duplicate = (id: string) => this.engine.duplicate(id);
    remove = (id: string) => this.engine.remove(id);
    undo = () => this.engine.undo();
    move = (id: string, toIndex: number) => this.engine.move(id, toIndex);
    search = (q: string) => this.engine.search(q);
    bodyOf = (id: string) => this.engine.bodyOf(id);
    cachedBody = (id: string) => this.engine.cachedBody(id);
    showToast = (text: string, actionLabel?: string, onAction?: () => void) =>
        this.engine.showToast(text, actionLabel, onAction);
    dismissToast = () => this.engine.dismissToast();
    unmount = () => this.engine.unmount();
}

export const notes = new NotesStore();
