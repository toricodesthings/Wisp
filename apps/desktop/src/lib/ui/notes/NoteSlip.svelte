<script lang="ts">
    import { inkVar, relativeTime } from "../../modules/notes.ts";
    import { highlightSegments } from "../../modules/notesView.ts";
    import NoteCardHead from "./NoteCardHead.svelte";
    import type { NoteCardProps } from "./noteCollection.ts";

    type Props = NoteCardProps & {
        active: boolean;
        dragging?: boolean;
        dropHere?: boolean;
        query?: string;
        snippetOverride?: string;
    };

    let {
        note,
        active,
        menuOpen = false,
        dragging = false,
        dropHere = false,
        query = "",
        snippetOverride = "",
        onopen,
        onmenu,
        onkeydown,
        onpointerdown,
    }: Props = $props();

    const previewText = $derived(snippetOverride || note.snippet);
    const previewParts = $derived(highlightSegments(previewText, query));
    const when = $derived(relativeTime(note.updated));
</script>

<div
    class={["slip note-card", active && "on", menuOpen && "menu-open", dragging && "dragging", dropHere && "drop-here"]}
    style:--c={inkVar(note.ink)}
    role="option"
    aria-selected={active}
    tabindex={active ? 0 : -1}
    data-note-id={note.id}
    onclick={onopen}
    {onkeydown}
    {onpointerdown}
>
    <NoteCardHead {note} {query} {when} {menuOpen} {onmenu} />
    {#if previewText}
        <div class="sp">
            {#each previewParts as part, i (i)}
                {#if part.hit}<mark>{part.text}</mark>{:else}{part.text}{/if}
            {/each}
        </div>
    {/if}
</div>

<style>
    .slip {
        position: relative;
        flex: none;
        padding: 8px 12px;
        border-radius: var(--r-row);
        corner-shape: superellipse(1.3);
        cursor: pointer;
        background: radial-gradient(
            110% 120% at 0% 0%,
            color-mix(in oklab, var(--c) 15%, transparent),
            transparent 62%
        );
        transition:
            background-color 140ms var(--ease-fold),
            box-shadow 140ms var(--ease-fold),
            opacity 140ms var(--ease-fold);
    }

    .slip.on {
        background:
            radial-gradient(110% 120% at 0% 0%, color-mix(in oklab, var(--c) 22%, transparent), transparent 66%),
            var(--card-hi);
        box-shadow:
            inset 0 1px 0 var(--card-rim),
            inset 0 0 0 1px color-mix(in oklab, var(--c) 38%, transparent);
    }

    .slip.on :global(.st) {
        color: var(--ink);
    }

    .slip.dragging,
    .slip.dragging:hover {
        z-index: 2;
        background:
            radial-gradient(110% 120% at 0% 0%, color-mix(in oklab, var(--c) 22%, transparent), transparent 66%),
            var(--glass-fallback);
        box-shadow:
            inset 0 1px 0 var(--card-rim),
            var(--shadow-float);
    }

    .slip.drop-here {
        box-shadow: inset 0 0 0 1.5px color-mix(in oklab, var(--accent) 45%, transparent);
    }

    .sp {
        margin: 4px 0 0 16px;
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
        font: 400 var(--t-xs)/1.35 var(--font-sans);
        color: var(--ink-muted);
    }

    .slip :global(mark) {
        background: var(--note-mark);
        color: inherit;
        border-radius: 4px;
        padding: 0 2px;
    }

    @media (hover: hover) {
        .slip:hover {
            background:
                radial-gradient(110% 120% at 0% 0%, color-mix(in oklab, var(--c) 20%, transparent), transparent 66%),
                var(--card-hi);
        }
    }

    @media (prefers-reduced-motion: reduce) {
        .slip {
            transition: var(--still);
        }
    }

    :global(:root[data-calm="true"]) .slip {
        transition: var(--still);
    }
</style>
