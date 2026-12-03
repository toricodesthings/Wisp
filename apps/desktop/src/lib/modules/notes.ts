import { move } from "./order.ts";

export const INKS = ["yellow", "orange", "pink", "green", "blue"] as const;
export type Ink = (typeof INKS)[number];

export const INK_WORDS: Record<Ink, string> = {
    yellow: "Yellow",
    orange: "Orange",
    pink: "Pink",
    green: "Green",
    blue: "Blue",
};

export type NoteMeta = {
    id: string;
    ink: Ink | null;
    pinned: boolean;
    created: number;
    updated: number;
    title: string;
    snippet: string;
};

export type NotesIndex = {
    v: 1;
    inks: Partial<Record<Ink, string>>;
    notes: NoteMeta[];
    recent: string[];
};

export type ProseMark = {
    type: string;
    attrs?: Record<string, unknown>;
};

export type ProseNode = {
    type: string;
    attrs?: Record<string, unknown>;
    text?: string;
    marks?: ProseMark[];
    content?: ProseNode[];
};

export type ProseDoc = {
    type: "doc";
    content?: ProseNode[];
};

export function emptyDoc(): ProseDoc {
    return { type: "doc", content: [{ type: "heading", attrs: { level: 1 } }] };
}

export function emptyIndex(): NotesIndex {
    return { v: 1, inks: {}, notes: [], recent: [] };
}

function isInk(value: unknown): value is Ink {
    return typeof value === "string" && (INKS as readonly string[]).includes(value);
}

export function parseIndex(raw: string | null): NotesIndex {
    if (!raw) return emptyIndex();
    let parsed: unknown;
    try {
        parsed = JSON.parse(raw);
    } catch {
        return emptyIndex();
    }
    if (!parsed || typeof parsed !== "object") return emptyIndex();
    const r = parsed as Record<string, unknown>;
    const inks: Partial<Record<Ink, string>> = {};
    if (r.inks && typeof r.inks === "object") {
        for (const k of INKS) {
            const name = (r.inks as Record<string, unknown>)[k];
            if (typeof name === "string" && name.trim()) inks[k] = name.trim();
        }
    }
    const notes: NoteMeta[] = [];
    if (Array.isArray(r.notes)) {
        for (const item of r.notes) {
            if (!item || typeof item !== "object") continue;
            const n = item as Record<string, unknown>;
            if (typeof n.id !== "string" || !n.id) continue;
            notes.push({
                id: n.id,
                ink: isInk(n.ink) ? n.ink : null,
                pinned: Boolean(n.pinned),
                created: typeof n.created === "number" && Number.isFinite(n.created) ? n.created : 0,
                updated: typeof n.updated === "number" && Number.isFinite(n.updated) ? n.updated : 0,
                title: typeof n.title === "string" ? n.title : "",
                snippet: typeof n.snippet === "string" ? n.snippet : "",
            });
        }
    }
    const ids = new Set(notes.map((n) => n.id));
    const recent = Array.isArray(r.recent)
        ? [...new Set(r.recent.filter((id): id is string => typeof id === "string" && ids.has(id)))].slice(0, 3)
        : [];
    return { v: 1, inks, notes, recent };
}

function inlineText(node: ProseNode | undefined): string {
    if (!node) return "";
    if (node.type === "text") return node.text ?? "";
    if (node.type === "hardBreak") return " ";
    if (!node.content) return "";
    return node.content.map(inlineText).join("");
}

function blockTexts(node: ProseNode | undefined, out: string[]): void {
    if (!node) return;
    if (node.type === "text") {
        if (node.text) out.push(node.text);
        return;
    }
    if (node.type === "paragraph" || node.type === "heading" || node.type === "codeBlock") {
        const text = inlineText(node).trim();
        if (text) out.push(text);
        return;
    }
    if (node.content) {
        for (const child of node.content) blockTexts(child, out);
    }
}

export function titleOf(doc: ProseDoc | null | undefined): string {
    const first = doc?.content?.[0];
    if (!first) return "";
    return inlineText(first).replace(/\s+/g, " ").trim().slice(0, 80);
}

export function snippetOf(doc: ProseDoc | null | undefined): string {
    const blocks = doc?.content?.slice(1);
    if (!blocks?.length) return "";
    const parts: string[] = [];
    for (const block of blocks) blockTexts(block, parts);
    return parts.join(" ").replace(/\s+/g, " ").trim().slice(0, 160);
}

function hasStructureOrText(node: ProseNode): boolean {
    if (node.type === "text") return Boolean(node.text && node.text.trim().length > 0);
    if (node.type === "taskItem" || node.type === "horizontalRule" || node.type === "codeBlock") return true;
    return Boolean(node.content?.some(hasStructureOrText));
}

export function isBlank(doc: ProseDoc | null | undefined): boolean {
    if (!doc?.content?.length) return true;
    return !doc.content.some(hasStructureOrText);
}

export function newMeta(ink: Ink | null = "yellow", now = Date.now(), id: string = crypto.randomUUID()): NoteMeta {
    return {
        id,
        ink,
        pinned: false,
        created: now,
        updated: now,
        title: "",
        snippet: "",
    };
}

export function ordered(notes: readonly NoteMeta[]): NoteMeta[] {
    const pinned: NoteMeta[] = [];
    const rest: NoteMeta[] = [];
    for (const n of notes) (n.pinned ? pinned : rest).push(n);
    return [...pinned, ...rest];
}

export function reorder(notes: readonly NoteMeta[], id: string, toIndex: number): NoteMeta[] {
    const from = notes.findIndex((n) => n.id === id);
    if (from === -1) return [...notes];
    const clamped = Math.max(0, Math.min(notes.length - 1, toIndex));
    return move(notes, from, clamped);
}

export function touchRecent(recent: readonly string[], id: string): string[] {
    return [id, ...recent.filter((x) => x !== id)].slice(0, 3);
}

export function inkLabel(inks: Partial<Record<Ink, string>>, ink: Ink | null): string {
    if (!ink) return "No ink";
    const named = inks[ink]?.trim();
    return named || INK_WORDS[ink];
}

export function inkVar(ink: Ink | null): string {
    return ink ? `var(--note-${ink})` : "var(--ink-muted)";
}

export function fileName(title: string): string {
    const cleaned = [...title]
        .filter((ch) => {
            const c = ch.charCodeAt(0);
            return c >= 32 && c !== 127;
        })
        .join("")
        .replace(/[\\/:*?"<>|]/g, "")
        .replace(/\s+/g, " ")
        .trim()
        .slice(0, 80)
        .trim();
    return cleaned || "Untitled";
}

export function relativeTime(ts: number, now = Date.now()): string {
    if (!ts || !Number.isFinite(ts)) return "";
    const diffMs = Math.max(0, now - ts);
    const min = Math.floor(diffMs / 60_000);
    if (min < 1) return "Just now";
    if (min < 60) return `${min} min ago`;
    const d = new Date(ts);
    const cur = new Date(now);
    if (d.toDateString() === cur.toDateString()) {
        return d.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" }).toLowerCase();
    }
    const yesterday = new Date(cur);
    yesterday.setDate(cur.getDate() - 1);
    if (d.toDateString() === yesterday.toDateString()) return "Yesterday";
    if (diffMs < 6 * 86_400_000) return d.toLocaleDateString([], { weekday: "short" });
    return d.toLocaleDateString([], { month: "short", day: "numeric" });
}
