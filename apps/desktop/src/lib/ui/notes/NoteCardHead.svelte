<script lang="ts">
    import type { NoteMeta } from "../../modules/notes.ts";
    import { highlightSegments } from "../../modules/notesView.ts";
    import Icon from "../Icon.svelte";

    type Props = {
        note: NoteMeta;
        query?: string;
        when?: string;
        large?: boolean;
        menuOpen?: boolean;
        onmenu: (trigger: HTMLElement) => void;
    };

    let { note, query = "", when = "", large = false, menuOpen = false, onmenu }: Props = $props();

    const parts = $derived(highlightSegments(note.title || "Untitled", query));
</script>

<div class={["s1", large && "large"]}>
    <span class="dot" aria-hidden="true"></span>
    <span class={["st", !note.title && "untitled"]}>
        {#each parts as part, i (i)}
            {#if part.hit}<mark>{part.text}</mark>{:else}{part.text}{/if}
        {/each}
    </span>
    {#if note.pinned}
        <span class="pin" aria-label="Pinned"><Icon name="tack" size={large ? 14 : 13} /></span>
    {/if}
    {#if when}
        <span class="sw">{when}</span>
    {/if}
    <button
        type="button"
        class="kb"
        aria-label="Note options"
        aria-haspopup="menu"
        aria-expanded={menuOpen}
        onclick={(e) => {
            e.stopPropagation();
            onmenu(e.currentTarget);
        }}
    >
        <Icon name="kebab" size={large ? 16 : 15} />
    </button>
</div>

<style>
    .s1 {
        display: flex;
        align-items: center;
        gap: 8px;
    }

    .dot {
        display: inline-block;
        flex: none;
        width: 8px;
        height: 8px;
        border-radius: 999px;
        background: var(--c);
    }

    .st {
        flex: 1;
        min-width: 0;
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
        font: 550 14px/1.3 var(--font-display);
        color: var(--ink-soft);
    }

    .large .st {
        font-size: 15px;
        color: var(--ink);
    }

    .st.untitled {
        color: var(--ink-muted);
    }

    .pin {
        display: inline-flex;
        color: var(--ink-muted);
    }

    .sw {
        font: 400 11.5px/1 var(--font-sans);
        color: var(--ink-muted);
        white-space: nowrap;
    }

    .kb {
        display: none;
        place-items: center;
        width: 24px;
        height: 24px;
        margin: -4px -6px -4px 0;
        border-radius: 999px;
        background: var(--item);
        color: var(--ink-soft);
        cursor: pointer;
    }

    :global(.menu-open) .kb,
    :global(:focus-within) > .s1 .kb {
        display: grid;
    }

    :global(.menu-open) .sw,
    :global(.menu-open) .pin,
    :global(:focus-within) > .s1 .sw,
    :global(:focus-within) > .s1 .pin {
        display: none;
    }

    @media (hover: hover) {
        :global(.note-card:hover) .kb {
            display: grid;
        }

        :global(.note-card:hover) .sw,
        :global(.note-card:hover) .pin {
            display: none;
        }
    }
</style>
