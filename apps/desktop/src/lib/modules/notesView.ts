import { INKS, inkLabel, ordered, type Ink, type NoteMeta, type ProseDoc, type ProseNode } from "./notes.ts";

export function filterNotes(
    notes: readonly NoteMeta[],
    inkFilter: Ink | "all",
    query: string,
    hitIds: ReadonlySet<string>,
): NoteMeta[] {
    const byInk = inkFilter === "all" ? notes : notes.filter((n) => n.ink === inkFilter);
    const sorted = ordered(byInk);
    const q = query.trim().toLowerCase();
    if (!q) return sorted;
    return sorted.filter(
        (n) => hitIds.has(n.id) || n.title.toLowerCase().includes(q) || n.snippet.toLowerCase().includes(q),
    );
}

export type NotesView = "desk" | "closed" | "board";

export function viewOf(opts: { shelf: boolean; count: number; board: boolean }): NotesView {
    if (opts.board && opts.count > 0) return "board";
    if (opts.count === 0) return "closed";
    return opts.shelf ? "desk" : "closed";
}

export function inkCounts(notes: readonly NoteMeta[]): Record<Ink | "all", number> {
    const counts: Record<Ink | "all", number> = {
        all: notes.length,
        yellow: 0,
        orange: 0,
        pink: 0,
        green: 0,
        blue: 0,
    };
    for (const n of notes) {
        if (n.ink && INKS.includes(n.ink)) counts[n.ink] += 1;
    }
    return counts;
}

export function filterHeader(ink: Ink | "all", inks: Partial<Record<Ink, string>>, count: number): string {
    if (ink === "all") return "";
    const label = inkLabel(inks, ink);
    return `${label} · ${count} ${count === 1 ? "note" : "notes"}`;
}

export type HighlightSegment = { text: string; hit: boolean };

export function highlightSegments(text: string, query: string): HighlightSegment[] {
    const q = query.trim();
    if (!q || !text) return text ? [{ text, hit: false }] : [];
    const lower = text.toLowerCase();
    const qLower = q.toLowerCase();
    const out: HighlightSegment[] = [];
    let pos = 0;
    while (pos < text.length) {
        const idx = lower.indexOf(qLower, pos);
        if (idx === -1) {
            out.push({ text: text.slice(pos), hit: false });
            break;
        }
        if (idx > pos) out.push({ text: text.slice(pos, idx), hit: false });
        out.push({ text: text.slice(idx, idx + q.length), hit: true });
        pos = idx + q.length;
    }
    return out;
}

export type TodoPreviewItem = { text: string; checked: boolean };

function nodeText(node: ProseNode): string {
    if (node.type === "text") return node.text ?? "";
    return (node.content ?? []).map(nodeText).join("");
}

export function todoPreview(doc: ProseDoc | undefined, max = 5): TodoPreviewItem[] {
    if (!doc?.content) return [];
    const items: TodoPreviewItem[] = [];
    const walk = (nodes: readonly ProseNode[]) => {
        for (const n of nodes) {
            if (items.length >= max) return;
            if (n.type === "taskItem") {
                const text = (n.content ?? [])
                    .filter((c) => c.type === "paragraph")
                    .map(nodeText)
                    .join(" ")
                    .trim();
                items.push({ text, checked: Boolean(n.attrs?.checked) });
            } else if (n.content) {
                walk(n.content);
            }
        }
    };
    walk(doc.content);
    return items;
}
