import { invoke, isTauri } from "@tauri-apps/api/core";
import { createLogger } from "../log.ts";
import { emptyDoc, fileName, parseIndex, type NotesIndex, type ProseDoc } from "../modules/notes.ts";
import { docToHtml, paperForLocale } from "../modules/noteExport.ts";
import { toMarkdown, toPlain } from "../modules/noteText.ts";
import { watchOutside } from "./window.ts";

const log = createLogger("notes");

export type SearchHit = { id: string; snippet: string };
export type ExportFormat = "md" | "txt" | "docx" | "pdf";
export type PaperSize = "letter" | "a4";

export type NotesBackend = {
    loadNotes: () => Promise<NotesIndex>;
    readNote: (id: string) => Promise<ProseDoc>;
    saveNote: (id: string, body: ProseDoc, durable: boolean) => Promise<void>;
    saveIndex: (index: NotesIndex, durable: boolean) => Promise<void>;
    purgeNote: (id: string) => Promise<void>;
    searchNotes: (query: string) => Promise<SearchHit[]>;
};

const INDEX_KEY = "wisp.notes.index";
const SEED_KEY = "wisp.notes.seeded";
const bodyKey = (id: string) => `wisp.notes.body.${id}`;

async function ensurePreviewSeed(): Promise<void> {
    if (!__WISP_PREVIEW__ || isTauri() || typeof localStorage === "undefined") return;
    if (localStorage.getItem(SEED_KEY) || localStorage.getItem(INDEX_KEY)) return;
    const { buildSeededNotes } = await import("../modules/notesFixtures.ts");
    const seeded = buildSeededNotes();
    localStorage.setItem(INDEX_KEY, JSON.stringify(seeded.index));
    for (const [id, doc] of Object.entries(seeded.bodies)) {
        localStorage.setItem(bodyKey(id), JSON.stringify(doc));
    }
    localStorage.setItem(SEED_KEY, "1");
}

function snippetAround(text: string, queryLower: string): string | null {
    const lower = text.toLowerCase();
    const pos = lower.indexOf(queryLower);
    if (pos === -1) return null;
    const start = Math.max(0, pos - 24);
    const end = Math.min(text.length, start + 80);
    const slice = text.slice(start, end).replace(/\s+/g, " ").trim();
    return `${start > 0 ? "…" : ""}${slice}${end < text.length ? "…" : ""}`;
}

export async function loadNotes(): Promise<NotesIndex> {
    if (isTauri()) {
        try {
            const raw = await invoke<string>("notes_load");
            return parseIndex(raw);
        } catch (err) {
            log.error("notes_load failed", err);
            throw err;
        }
    }
    await ensurePreviewSeed();
    if (typeof localStorage === "undefined") return parseIndex(null);
    return parseIndex(localStorage.getItem(INDEX_KEY));
}

export async function readNote(id: string): Promise<ProseDoc> {
    if (isTauri()) {
        try {
            const raw = await invoke<string>("note_read", { id });
            return JSON.parse(raw) as ProseDoc;
        } catch (err) {
            log.warn("note_read failed", { err: String(err) });
            return emptyDoc();
        }
    }
    if (typeof localStorage === "undefined") return emptyDoc();
    const raw = localStorage.getItem(bodyKey(id));
    if (!raw) return emptyDoc();
    try {
        return JSON.parse(raw) as ProseDoc;
    } catch {
        return emptyDoc();
    }
}

export async function saveNote(id: string, body: ProseDoc, durable = false): Promise<void> {
    const serialized = JSON.stringify(body);
    if (isTauri()) {
        await invoke("note_save", { id, body: serialized, durable });
        return;
    }
    if (typeof localStorage !== "undefined") {
        localStorage.setItem(bodyKey(id), serialized);
    }
}

export async function saveIndex(index: NotesIndex, durable = false): Promise<void> {
    const serialized = JSON.stringify(index);
    if (isTauri()) {
        await invoke("notes_index_save", { index: serialized, durable });
        return;
    }
    if (typeof localStorage !== "undefined") {
        localStorage.setItem(INDEX_KEY, serialized);
    }
}

export async function purgeNote(id: string): Promise<void> {
    if (isTauri()) {
        await invoke("note_purge", { id });
        return;
    }
    if (typeof localStorage !== "undefined") {
        localStorage.removeItem(bodyKey(id));
    }
}

export async function searchNotes(query: string): Promise<SearchHit[]> {
    const q = query.trim();
    if (!q) return [];
    if (isTauri()) {
        try {
            return await invoke<SearchHit[]>("notes_search", { query: q });
        } catch (err) {
            log.warn("notes_search failed", { err: String(err) });
            return [];
        }
    }
    if (typeof localStorage === "undefined") return [];
    const index = parseIndex(localStorage.getItem(INDEX_KEY));
    const qLower = q.toLowerCase();
    const hits: SearchHit[] = [];
    for (const meta of index.notes) {
        const raw = localStorage.getItem(bodyKey(meta.id));
        if (!raw) continue;
        try {
            const text = toPlain(JSON.parse(raw) as ProseDoc);
            const snippet = snippetAround(text, qLower);
            if (snippet) hits.push({ id: meta.id, snippet });
        } catch {
            // Skip unreadable local body.
        }
    }
    return hits;
}

export async function exportNote(
    format: ExportFormat,
    name: string,
    doc: ProseDoc,
    html: string,
    text: string,
    paper: PaperSize,
): Promise<string | null> {
    if (!isTauri()) {
        throw new Error("Native file export requires Tauri");
    }
    return invoke<string | null>("export_note", {
        format,
        name,
        doc: JSON.stringify(doc),
        html,
        text,
        paper,
    });
}

function downloadBlob(name: string, content: string, mime: string) {
    const blob = new Blob([content], { type: mime });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = name;
    a.click();
    URL.revokeObjectURL(url);
}

export async function saveNoteAs(
    format: ExportFormat,
    title: string,
    doc: ProseDoc,
    html?: string,
): Promise<string | null> {
    const base = fileName(title);
    const text = format === "md" ? toMarkdown(doc) : toPlain(doc);

    if (!isTauri()) {
        if (format !== "md" && format !== "txt") {
            throw new Error("Word and PDF export require the desktop app");
        }
        const filename = `${base}.${format}`;
        downloadBlob(filename, text, format === "md" ? "text/markdown;charset=utf-8" : "text/plain;charset=utf-8");
        return filename;
    }

    const richHtml = html ?? docToHtml(doc);
    void watchOutside(false);
    try {
        return await exportNote(format, base, doc, richHtml, text, paperForLocale());
    } finally {
        void watchOutside(true);
    }
}

export const canExportNative = (): boolean => isTauri();

export const notesBackend: NotesBackend = {
    loadNotes,
    readNote,
    saveNote,
    saveIndex,
    purgeNote,
    searchNotes,
};
