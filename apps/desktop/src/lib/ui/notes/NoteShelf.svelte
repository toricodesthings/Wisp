<script lang="ts">
    import type { NoteMeta } from "../../modules/notes.ts";
    import { filterHeader, filterNotes } from "../../modules/notesView.ts";
    import Icon from "../Icon.svelte";
    import Button from "../primitives/Button.svelte";
    import { startReorderDrag } from "../primitives/reorder.ts";
    import InkFilter from "./InkFilter.svelte";
    import NoteSearchHead from "./NoteSearchHead.svelte";
    import NoteSlip from "./NoteSlip.svelte";
    import { handleNoteKey, type NoteCollectionProps } from "./noteCollection.ts";

    type Props = NoteCollectionProps & {
        openId: string;
        onboard: () => void;
    };

    let {
        notes,
        inks,
        openId,
        menuId,
        inkFilter,
        query,
        hits,
        searchInput = $bindable(),
        ontoggleshelf,
        onboard,
        onopen,
        onmenu,
        oninkfilter,
        onsearch,
        onmove,
        ondelete,
    }: Props = $props();

    let listEl = $state<HTMLDivElement>();
    let dragId = $state<string | null>(null);
    let dropIndex = $state<number | null>(null);

    const hitMap = $derived(new Map(hits.map((h) => [h.id, h.snippet])));
    const displayed = $derived(filterNotes(notes, inkFilter, query, new Set(hitMap.keys())));
    const pinnedList = $derived(query.trim() ? [] : displayed.filter((n) => n.pinned));
    const restList = $derived(query.trim() ? displayed : displayed.filter((n) => !n.pinned));
    const headerText = $derived(
        query.trim()
            ? `${displayed.length} ${displayed.length === 1 ? "note matches" : "notes match"}`
            : filterHeader(inkFilter, inks, displayed.length),
    );

    function onSlipPointer(note: NoteMeta, event: PointerEvent) {
        if (query.trim() || inkFilter !== "all") return;
        startReorderDrag({
            event,
            container: listEl,
            attr: "data-note-id",
            startIndex: notes.findIndex((n) => n.id === note.id),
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

    function onSlipKey(note: NoteMeta, index: number, event: KeyboardEvent) {
        handleNoteKey({
            event,
            note,
            index,
            cols: 1,
            displayed,
            allNotes: notes,
            container: listEl,
            onopen,
            onmove,
            ondelete,
        });
    }
</script>

{#snippet slipRow(note: NoteMeta, idx: number)}
    <NoteSlip
        {note}
        active={note.id === openId}
        menuOpen={note.id === menuId}
        dragging={note.id === dragId}
        dropHere={idx === dropIndex && note.id !== dragId}
        {query}
        snippetOverride={hitMap.get(note.id) ?? ""}
        onopen={() => onopen(note.id)}
        onmenu={(trigger) => onmenu(note.id, trigger)}
        onkeydown={(e) => onSlipKey(note, idx, e)}
        onpointerdown={(e) => onSlipPointer(note, e)}
    />
{/snippet}

<aside
    class="shelf-col settle"
    style="--settle-x:-28px;--settle-y:0px;--settle-s:1;--settle-t:240ms"
    aria-label="Notes"
>
    <NoteSearchHead {query} bind:searchInput {ontoggleshelf} {onsearch} />

    <div class="ink-row">
        <InkFilter value={inkFilter} {inks} onchange={oninkfilter} />
        <Button
            variant="control"
            size={36}
            aria-label="Board: arrange every note"
            aria-pressed="false"
            onclick={onboard}
        >
            <Icon name="board" size={16} />
        </Button>
    </div>

    {#if headerText}
        <div class="hits">{headerText}</div>
    {/if}

    <div class="slips" role="listbox" aria-label="Notes" bind:this={listEl}>
        {#each pinnedList as note, i (note.id)}
            {@render slipRow(note, i)}
        {/each}
        {#if pinnedList.length > 0 && restList.length > 0}
            <div class="gap" aria-hidden="true"></div>
        {/if}
        {#each restList as note, i (note.id)}
            {@render slipRow(note, pinnedList.length + i)}
        {/each}
    </div>
</aside>

<style>
    .shelf-col {
        position: relative;
        display: flex;
        flex-direction: column;
        min-width: 0;
        min-height: 0;
        height: 100%;
    }

    .ink-row {
        display: flex;
        align-items: center;
        justify-content: space-between;
        margin-top: 12px;
        flex: none;
    }

    .hits {
        margin: 8px 4px 0;
        font: 500 var(--t-xs)/1.3 var(--font-display);
        color: var(--ink-muted);
    }

    .slips {
        flex: 1;
        min-height: 0;
        margin-top: 12px;
        display: flex;
        flex-direction: column;
        gap: 8px;
        padding-bottom: 48px;
        overflow-y: auto;
        scrollbar-width: none;
        mask-image: linear-gradient(180deg, black 82%, transparent);
    }

    .slips::-webkit-scrollbar {
        display: none;
    }

    .gap {
        flex: none;
        height: 8px;
    }
</style>
