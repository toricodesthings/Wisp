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

export function handleNoteKey(opts: {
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
}): void {
    const { event, note, index, cols, displayed, allNotes, container, onopen, onmove, ondelete } = opts;
    const delta = gridArrowDelta(event.key, cols);
    if (delta !== 0) {
        event.preventDefault();
        if (event.altKey) {
            const rawIdx = allNotes.findIndex((n) => n.id === note.id);
            if (rawIdx !== -1) onmove(note.id, rawIdx + delta);
        } else {
            const nextIdx =
                cols === 1
                    ? (index + delta + displayed.length) % displayed.length
                    : Math.max(0, Math.min(displayed.length - 1, index + delta));
            const target = displayed[nextIdx];
            if (target) container?.querySelector<HTMLElement>(`[data-note-id="${target.id}"]`)?.focus();
        }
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
