<script lang="ts">
    import type { NoteMeta, ProseDoc } from "../../modules/notes.ts";
    import { filterNotes } from "../../modules/notesView.ts";
    import Icon from "../Icon.svelte";
    import Button from "../primitives/Button.svelte";
    import { startReorderDrag } from "../primitives/reorder.ts";
    import InkFilter from "./InkFilter.svelte";
    import NoteSearchHead from "./NoteSearchHead.svelte";
    import NoteSticky from "./NoteSticky.svelte";
    import { handleNoteKey, type NoteCollectionProps } from "./noteCollection.ts";

    type Props = NoteCollectionProps & {
        bodyFor: (id: string) => ProseDoc | undefined;
        onleaveboard: () => void;
    };

    let {
        notes,
        inks,
        menuId,
        inkFilter,
        query,
        hits,
        bodyFor,
        searchInput = $bindable(),
        ontoggleshelf,
        onleaveboard,
        onopen,
        onmenu,
        oninkfilter,
        onsearch,
        onmove,
        ondelete,
    }: Props = $props();

    let gridEl = $state<HTMLDivElement>();
    let dragId = $state<string | null>(null);
    let dropIndex = $state<number | null>(null);

    const list = $derived(filterNotes(notes, inkFilter, query, new Set(hits.map((h) => h.id))));

    function onStickyPointer(note: NoteMeta, event: PointerEvent) {
        if (query.trim() || inkFilter !== "all") return;
        startReorderDrag({
            event,
            container: gridEl,
            attr: "data-note-id",
            startIndex: notes.findIndex((n) => n.id === note.id),
            threshold: 8,
            onDrag: (slot) => {
                dragId = note.id;
                dropIndex = slot;
            },
            onDrop: (_from, to) => onmove(note.id, to),
            onEnd: () => {
                dragId = null;
                dropIndex = null;
            },
        });
    }

    function onStickyKey(note: NoteMeta, index: number, event: KeyboardEvent) {
        handleNoteKey({
            event,
            note,
            index,
            cols: 4,
            displayed: list,
            allNotes: notes,
            container: gridEl,
            onopen,
            onmove,
            ondelete,
        });
    }
</script>

<div class="board-wrap">
    <div class="bar settle" style="--settle-y:-8px;--settle-s:1">
        <NoteSearchHead {query} bind:searchInput searchClass="board-search" {ontoggleshelf} {onsearch} />

        <div class="bar-mid">
            <InkFilter value={inkFilter} {inks} onchange={oninkfilter} />
        </div>

        <div class="bar-right">
            <Button
                variant="control"
                size={34}
                pressed
                aria-label="Back to the page"
                aria-pressed="true"
                onclick={onleaveboard}
            >
                <Icon name="board" size={16} />
            </Button>
        </div>
    </div>

    <div class="board" bind:this={gridEl}>
        {#each list as note, i (note.id)}
            <div class={["cell", note.id === dragId && "lifted"]}>
                {#if dropIndex === i && dragId && dragId !== note.id}
                    <div class="drop-slot" aria-hidden="true"></div>
                {/if}
                <NoteSticky
                    {note}
                    index={i}
                    body={bodyFor(note.id)}
                    menuOpen={note.id === menuId}
                    lifted={note.id === dragId}
                    onopen={() => onopen(note.id)}
                    onmenu={(trigger) => onmenu(note.id, trigger)}
                    onkeydown={(e) => onStickyKey(note, i, e)}
                    onpointerdown={(e) => onStickyPointer(note, e)}
                />
            </div>
        {/each}
    </div>
</div>

<style>
    .board-wrap {
        display: flex;
        flex-direction: column;
        height: 100%;
        min-height: 0;
    }

    .bar {
        display: grid;
        grid-template-columns: 1fr auto 1fr;
        align-items: center;
        height: 34px;
        flex: none;
    }

    .bar :global(.board-search) {
        flex: none;
        width: 220px;
    }

    .bar-mid {
        display: flex;
        justify-content: center;
    }

    .bar-right {
        display: flex;
        justify-content: flex-end;
    }

    .board {
        position: relative;
        flex: 1;
        min-height: 0;
        margin-top: 12px;
        padding-bottom: 48px;
        display: grid;
        grid-template-columns: repeat(4, minmax(0, 1fr));
        grid-auto-rows: 184px;
        gap: 12px;
        overflow-y: auto;
        scrollbar-width: none;
    }

    .board::-webkit-scrollbar {
        display: none;
    }

    .cell {
        position: relative;
    }

    .cell.lifted {
        z-index: 4;
    }

    .drop-slot {
        position: absolute;
        inset: 0;
        z-index: 3;
        pointer-events: none;
        border-radius: var(--r-card);
        corner-shape: superellipse(1.3);
        background: color-mix(in oklab, var(--accent) 8%, transparent);
        box-shadow: inset 0 0 0 1.5px color-mix(in oklab, var(--accent) 45%, transparent);
    }
</style>
