import type { SearchHit } from "../../platform/notes.ts";
import type { Ink, NoteMeta } from "../../modules/notes.ts";
import { gridArrowDelta } from "../primitives/reorder.ts";

export type NoteCardProps = {
    note: NoteMeta;
    menuOpen?: boolean;
    onopen: () => void;
    onmenu: (trigger: HTMLElement) => void;
    onkeydown?: (e: KeyboardEvent) => void;
    onpointerdown?: (e: PointerEvent) => void;
};

export type NoteCollectionProps = {
    notes: readonly NoteMeta[];
    inks: Partial<Record<Ink, string>>;
    menuId: string | null;
    inkFilter: Ink | "all";
    query: string;
    hits: readonly SearchHit[];
    searchInput?: HTMLInputElement;
    ontoggleshelf: () => void;
    onopen: (id: string) => void;
    onmenu: (id: string, trigger: HTMLElement) => void;
    oninkfilter: (ink: Ink | "all") => void;
    onsearch: (q: string) => void;
    onmove: (id: string, toIndex: number) => void;
    ondelete: (id: string) => void;
};

type NoteKeyOptions = {
    event: KeyboardEvent;
    note: NoteMeta;
    index: number;
    cols: number;
    displayed: readonly NoteMeta[];
    allNotes: readonly NoteMeta[];
    container: HTMLElement | undefined;
    onopen: (id: string) => void;
    onmove: (id: string, toIndex: number) => void;
    ondelete: (id: string) => void;
};

/** A single column wraps around; a grid stops at its edges. */
function neighbour(index: number, delta: number, cols: number, count: number): number {
    return cols === 1 ? (index + delta + count) % count : Math.max(0, Math.min(count - 1, index + delta));
}

function arrowNote(opts: NoteKeyOptions, delta: number): void {
    const { event, note, index, cols, displayed, allNotes, container, onmove } = opts;
    if (event.altKey) {
        const at = allNotes.findIndex((n) => n.id === note.id);
        if (at !== -1) onmove(note.id, at + delta);
        return;
    }
    const target = displayed[neighbour(index, delta, cols, displayed.length)];
    if (target) container?.querySelector<HTMLElement>(`[data-note-id="${target.id}"]`)?.focus();
}

export function handleNoteKey(opts: NoteKeyOptions): void {
    const { event, note, cols, onopen, ondelete } = opts;
    const delta = gridArrowDelta(event.key, cols);
    if (delta !== 0) {
        event.preventDefault();
        arrowNote(opts, delta);
        return;
    }
    if (event.key === "Enter" || (cols > 1 && event.key === " ")) {
        event.preventDefault();
        onopen(note.id);
    } else if (event.key === "Delete") {
        event.preventDefault();
        ondelete(note.id);
    }
}
