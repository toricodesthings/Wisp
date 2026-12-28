import type { NotesBackend, SearchHit } from "../platform/notes.ts";
import {
    emptyDoc,
    emptyIndex,
    isBlank,
    newMeta,
    ordered,
    reorder,
    snippetOf,
    titleOf,
    touchRecent,
    type Ink,
    type NoteMeta,
    type NotesIndex,
    type ProseDoc,
} from "./notes.ts";
import { createSaver, type Saver, type TimerHandle } from "./saver.ts";

export type SaveStatus = "saved" | "saving" | "failed";

export type NoteToastState =
    | { kind: "undo"; id: string; title: string; expiresAt: number }
    | { kind: "message"; text: string; actionLabel?: string; onAction?: () => void };

export type NotesSnapshot = {
    loaded: boolean;
    index: NotesIndex;
    openId: string;
    draft: NoteMeta | null;
    doc: ProseDoc;
    docVersion: number;
    board: boolean;
    query: string;
    hits: SearchHit[];
    inkFilter: Ink | "all";
    saveStatus: SaveStatus;
    toast: NoteToastState | null;
};

type PendingDelete = {
    meta: NoteMeta;
    at: number;
    wasRecent: boolean;
    body: ProseDoc | null;
};

export type EngineTimers = {
    now?: () => number;
    after?: (fn: () => void, ms: number) => TimerHandle;
    cancel?: (id: TimerHandle) => void;
    newId?: () => string;
};

type TimerName = "savingDelayTimer" | "retryTimer" | "indexTimer" | "undoExpireTimer" | "messageTimer" | "searchTimer";

export class NotesEngine {
    private backend: NotesBackend;
    private now: () => number;
    private after: (fn: () => void, ms: number) => TimerHandle;
    private cancel: (id: TimerHandle) => void;
    private newId: () => string;
    private onChange: (snap: NotesSnapshot) => void;

    private loaded = false;
    private index: NotesIndex = emptyIndex();
    private openId = "";
    private draft: NoteMeta | null = null;
    private doc: ProseDoc = emptyDoc();
    private docVersion = 0;
    private board = false;
    private query = "";
    private hits: SearchHit[] = [];
    private inkFilter: Ink | "all" = "all";
    private toast: NoteToastState | null = null;

    private bodies = new Map<string, ProseDoc>();
    private currentReader: (() => ProseDoc) | null = null;
    private saver: Saver | null = null;
    private saveStatus: SaveStatus = "saved";

    private readonly running: Record<TimerName, TimerHandle | null> = {
        savingDelayTimer: null,
        retryTimer: null,
        indexTimer: null,
        undoExpireTimer: null,
        messageTimer: null,
        searchTimer: null,
    };
    private indexDirty = false;
    private searchSeq = 0;
    private pendingDelete: PendingDelete | null = null;

    constructor(backend: NotesBackend, onChange: (snap: NotesSnapshot) => void, timers: EngineTimers = {}) {
        this.backend = backend;
        this.onChange = onChange;
        this.now = timers.now ?? (() => Date.now());
        this.after = timers.after ?? ((fn, ms) => setTimeout(fn, ms));
        this.cancel = timers.cancel ?? ((id) => clearTimeout(id));
        this.newId = timers.newId ?? (() => crypto.randomUUID());
    }

    snapshot(): NotesSnapshot {
        return {
            loaded: this.loaded,
            index: this.index,
            openId: this.openId,
            draft: this.draft,
            doc: this.doc,
            docVersion: this.docVersion,
            board: this.board,
            query: this.query,
            hits: this.hits,
            inkFilter: this.inkFilter,
            saveStatus: this.saveStatus,
            toast: this.toast,
        };
    }

    private emit() {
        this.onChange(this.snapshot());
    }

    private clearTimer(ref: TimerName) {
        const id = this.running[ref];
        if (id !== null) {
            this.cancel(id);
            this.running[ref] = null;
        }
    }

    private syncSaveStatus() {
        const prev = this.saveStatus;
        if (!this.saver) {
            this.saveStatus = "saved";
            this.clearTimer("savingDelayTimer");
            this.clearTimer("retryTimer");
        } else if (this.saver.failed()) {
            this.saveStatus = "failed";
            this.clearTimer("savingDelayTimer");
            if (this.running.retryTimer === null) {
                this.running.retryTimer = this.after(() => {
                    this.running.retryTimer = null;
                    if (this.saver?.failed()) this.saver.touch();
                }, 2000);
            }
        } else if (this.saver.pending(300)) {
            this.saveStatus = "saving";
            this.clearTimer("retryTimer");
        } else {
            this.saveStatus = "saved";
            this.clearTimer("retryTimer");
            if (this.saver.dirty() && this.running.savingDelayTimer === null) {
                this.running.savingDelayTimer = this.after(() => {
                    this.running.savingDelayTimer = null;
                    this.syncSaveStatus();
                }, 300);
            } else if (!this.saver.dirty()) {
                this.clearTimer("savingDelayTimer");
            }
        }
        if (this.saveStatus !== prev) this.emit();
    }

    private bindSaver(noteId: string) {
        this.saver?.destroy();
        this.clearTimer("savingDelayTimer");
        this.clearTimer("retryTimer");
        this.currentReader = null;
        this.saver = createSaver<ProseDoc>({
            read: () => (this.currentReader ? this.currentReader() : this.doc),
            write: async (doc, durable) => {
                await this.persistDoc(noteId, doc, durable);
            },
            now: this.now,
            after: this.after,
            cancel: this.cancel,
            onState: () => this.syncSaveStatus(),
        });
        this.saveStatus = "saved";
    }

    private async persistDoc(noteId: string, doc: ProseDoc, durable: boolean): Promise<void> {
        if (this.draft && this.draft.id === noteId) {
            if (isBlank(doc)) return;
            const now = this.now();
            const promoted: NoteMeta = {
                ...this.draft,
                title: titleOf(doc),
                snippet: snippetOf(doc),
                updated: now,
            };
            this.draft = null;
            this.index = {
                ...this.index,
                notes: [promoted, ...this.index.notes],
                recent: touchRecent(this.index.recent, noteId),
            };
            this.doc = doc;
            this.bodies.set(noteId, doc);
            await this.backend.saveNote(noteId, doc, durable);
            this.scheduleIndexSave(durable);
            this.emit();
            return;
        }

        const now = this.now();
        const title = titleOf(doc);
        const snippet = snippetOf(doc);
        this.doc = doc;
        this.bodies.set(noteId, doc);
        let metaChanged = false;
        const notes = this.index.notes.map((n) => {
            if (n.id !== noteId) return n;
            metaChanged = true;
            return { ...n, title, snippet, updated: now };
        });
        if (metaChanged) {
            this.index = { ...this.index, notes };
            this.emit();
        }
        await this.backend.saveNote(noteId, doc, durable);
        if (metaChanged) this.scheduleIndexSave(durable);
    }

    private scheduleIndexSave(immediate = false) {
        this.indexDirty = true;
        if (immediate) {
            this.clearTimer("indexTimer");
            this.indexDirty = false;
            void this.backend.saveIndex(this.index, true).catch(() => {});
            return;
        }
        if (this.running.indexTimer !== null) return;
        this.running.indexTimer = this.after(() => {
            this.running.indexTimer = null;
            if (!this.indexDirty) return;
            this.indexDirty = false;
            void this.backend.saveIndex(this.index, false).catch(() => {});
        }, 1000);
    }

    private commitPendingDelete() {
        const pending = this.pendingDelete;
        if (!pending) return;
        this.pendingDelete = null;
        this.clearTimer("undoExpireTimer");
        if (this.toast?.kind === "undo") this.toast = null;
        void this.backend.purgeNote(pending.meta.id).catch(() => {});
    }

    async load(): Promise<void> {
        if (this.loaded) return;
        this.index = await this.backend.loadNotes();
        this.loaded = true;
        if (this.index.notes.length > 0) {
            const firstRecent = this.index.recent.find((id) => this.index.notes.some((n) => n.id === id));
            const target = firstRecent ?? ordered(this.index.notes)[0].id;
            await this.open(target, false);
        } else {
            this.startDraft();
            this.emit();
        }
    }

    private startDraft() {
        const ink: Ink = this.inkFilter === "all" ? "yellow" : this.inkFilter;
        const meta = newMeta(ink, this.now(), this.newId());
        this.draft = meta;
        this.openId = meta.id;
        this.doc = emptyDoc();
        this.docVersion += 1;
        this.bindSaver(meta.id);
    }

    private async readCached(id: string): Promise<ProseDoc | null> {
        const cached = this.bodies.get(id);
        if (cached) return cached;
        try {
            return await this.backend.readNote(id);
        } catch {
            return null;
        }
    }

    async open(id: string, commitUndo = true): Promise<void> {
        if (commitUndo) this.commitPendingDelete();
        if (this.openId && this.openId !== id) {
            await this.flush();
        }
        const meta = this.index.notes.find((n) => n.id === id);
        if (!meta) return;
        const body = await this.readCached(id);
        if (!body) {
            if (!this.openId) this.startDraft();
            this.showToast("Couldn't open this note", "Try again", () => void this.open(id));
            return;
        }
        this.draft = null;
        this.bodies.set(id, body);
        this.openId = id;
        this.doc = body;
        this.docVersion += 1;
        this.board = false;
        this.bindSaver(id);
        const nextRecent = touchRecent(this.index.recent, id);
        if (nextRecent.join(",") !== this.index.recent.join(",")) {
            this.index = { ...this.index, recent: nextRecent };
            this.scheduleIndexSave(false);
        }
        this.emit();
    }

    async create(): Promise<void> {
        this.commitPendingDelete();
        await this.flush();
        this.board = false;
        this.startDraft();
        this.emit();
    }

    change(read: () => ProseDoc): void {
        this.commitPendingDelete();
        this.currentReader = read;
        this.saver?.touch();
    }

    async flush(): Promise<void> {
        if (this.saver) await this.saver.flush();
        if (this.indexDirty) {
            this.clearTimer("indexTimer");
            this.indexDirty = false;
            try {
                await this.backend.saveIndex(this.index, true);
            } catch {}
        }
    }

    setBoard(on: boolean): void {
        if (this.board === on) return;
        this.board = on;
        this.emit();
    }

    setInkFilter(ink: Ink | "all"): void {
        if (this.inkFilter === ink) return;
        this.inkFilter = ink;
        this.emit();
    }

    private patchMeta(id: string, update: (n: NoteMeta) => NoteMeta): void {
        this.commitPendingDelete();
        if (this.draft && this.draft.id === id) {
            this.draft = update(this.draft);
            this.emit();
            return;
        }
        this.index = {
            ...this.index,
            notes: this.index.notes.map((n) => (n.id === id ? update(n) : n)),
        };
        this.scheduleIndexSave(true);
        this.emit();
    }

    setInk(id: string, ink: Ink | null): void {
        this.patchMeta(id, (n) => ({ ...n, ink }));
    }

    nameInk(ink: Ink, name: string): void {
        this.commitPendingDelete();
        const trimmed = name.trim();
        const inks = { ...this.index.inks };
        if (trimmed) inks[ink] = trimmed;
        else delete inks[ink];
        this.index = { ...this.index, inks };
        this.scheduleIndexSave(true);
        this.emit();
    }

    pin(id: string): void {
        this.patchMeta(id, (n) => ({ ...n, pinned: !n.pinned }));
    }

    async duplicate(id: string): Promise<string | null> {
        this.commitPendingDelete();
        const idx = this.index.notes.findIndex((n) => n.id === id);
        if (idx === -1) return null;
        if (id === this.openId) await this.flush();
        const orig = this.index.notes[idx];
        const body = await this.readCached(id);
        if (!body) {
            this.showToast("Couldn't duplicate this note");
            return null;
        }
        const copyId = this.newId();
        const now = this.now();
        const copyMeta: NoteMeta = {
            ...orig,
            id: copyId,
            pinned: false,
            created: now,
            updated: now,
        };
        const notes = [...this.index.notes];
        notes.splice(idx + 1, 0, copyMeta);
        this.bodies.set(copyId, body);
        this.index = { ...this.index, notes };
        await this.backend.saveNote(copyId, body, true);
        this.scheduleIndexSave(true);
        this.emit();
        return copyId;
    }

    /** Saves and lets go of the open note, returning what was in the editor. */
    private async releaseOpen(): Promise<ProseDoc | null> {
        const live = this.currentReader ? this.currentReader() : this.doc;
        await this.flush();
        this.saver?.destroy();
        this.saver = null;
        this.openId = "";
        return live;
    }

    private offerUndo(id: string, title: string): void {
        this.clearTimer("messageTimer");
        this.clearTimer("undoExpireTimer");
        const expiresAt = this.now() + 15_000;
        this.toast = { kind: "undo", id, title: title || "Untitled", expiresAt };
        this.running.undoExpireTimer = this.after(() => {
            this.running.undoExpireTimer = null;
            this.commitPendingDelete();
            this.emit();
        }, 15_000);
    }

    async remove(id: string): Promise<void> {
        this.commitPendingDelete();
        if (this.draft && this.draft.id === id) {
            this.startDraft();
            this.emit();
            return;
        }
        const at = this.index.notes.findIndex((n) => n.id === id);
        if (at === -1) return;
        const isOpen = id === this.openId;
        const live = isOpen ? await this.releaseOpen() : null;
        const meta = this.index.notes[at];
        const wasRecent = this.index.recent.includes(id);
        this.pendingDelete = { meta, at, wasRecent, body: isOpen ? live : (this.bodies.get(id) ?? null) };

        const notes = this.index.notes.filter((n) => n.id !== id);
        const recent = this.index.recent.filter((x) => x !== id);
        this.index = { ...this.index, notes, recent };
        this.scheduleIndexSave(true);

        this.offerUndo(id, meta.title);

        if (isOpen) return this.openNext();
        this.emit();
    }

    /** After the open note is deleted: the most recent one left, else a blank draft. */
    private async openNext(): Promise<void> {
        const { notes, recent } = this.index;
        if (notes.length > 0) return this.open(recent[0] ?? ordered(notes)[0].id, false);
        this.startDraft();
        this.emit();
    }

    undo(): void {
        const pending = this.pendingDelete;
        if (!pending) return;
        this.pendingDelete = null;
        this.clearTimer("undoExpireTimer");
        const notes = [...this.index.notes];
        const pos = Math.max(0, Math.min(notes.length, pending.at));
        notes.splice(pos, 0, pending.meta);
        const recent = pending.wasRecent ? touchRecent(this.index.recent, pending.meta.id) : this.index.recent;
        if (pending.body) this.bodies.set(pending.meta.id, pending.body);
        this.index = { ...this.index, notes, recent };
        if (this.toast?.kind === "undo") this.toast = null;
        this.scheduleIndexSave(true);
        this.emit();
    }

    move(id: string, toIndex: number): void {
        this.commitPendingDelete();
        const next = reorder(this.index.notes, id, toIndex);
        this.index = { ...this.index, notes: next };
        this.scheduleIndexSave(true);
        this.emit();
    }

    search(q: string): void {
        this.query = q;
        this.clearTimer("searchTimer");
        const seq = ++this.searchSeq;
        const trimmed = q.trim();
        if (!trimmed) {
            this.hits = [];
            this.emit();
            return;
        }
        this.emit();
        this.running.searchTimer = this.after(() => {
            this.running.searchTimer = null;
            void this.backend.searchNotes(trimmed).then((res) => {
                if (seq !== this.searchSeq) return;
                this.hits = res;
                this.emit();
            });
        }, 150);
    }

    async bodyOf(id: string): Promise<ProseDoc> {
        if (id === this.openId) return this.currentReader ? this.currentReader() : this.doc;
        const cached = this.bodies.get(id);
        if (cached) return cached;
        const body = await this.backend.readNote(id);
        this.bodies.set(id, body);
        return body;
    }

    cachedBody(id: string): ProseDoc | undefined {
        return id === this.openId ? this.doc : this.bodies.get(id);
    }

    showToast(text: string, actionLabel?: string, onAction?: () => void): void {
        this.commitPendingDelete();
        this.clearTimer("messageTimer");
        this.toast = { kind: "message", text, actionLabel, onAction };
        this.emit();
        this.running.messageTimer = this.after(
            () => {
                this.running.messageTimer = null;
                if (this.toast?.kind === "message") {
                    this.toast = null;
                    this.emit();
                }
            },
            actionLabel ? 6000 : 3500,
        );
    }

    async unmount(): Promise<void> {
        this.commitPendingDelete();
        this.clearTimer("searchTimer");
        this.clearTimer("messageTimer");
        await this.flush();
    }
}
