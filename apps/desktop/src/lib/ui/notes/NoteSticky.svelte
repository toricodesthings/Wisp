<script lang="ts">
    import { inkVar, relativeTime, type ProseDoc } from "../../modules/notes.ts";
    import { todoPreview } from "../../modules/notesView.ts";
    import Icon from "../Icon.svelte";
    import NoteCardHead from "./NoteCardHead.svelte";
    import type { NoteCardProps } from "./noteCollection.ts";

    type Props = NoteCardProps & {
        body?: ProseDoc;
        lifted?: boolean;
        index?: number;
    };

    let {
        note,
        body,
        menuOpen = false,
        lifted = false,
        index = 0,
        onopen,
        onmenu,
        onkeydown,
        onpointerdown,
    }: Props = $props();

    const todos = $derived(todoPreview(body, 5));
    const when = $derived(relativeTime(note.updated));
</script>

<div
    class={["note-card settle sticky", menuOpen && "menu-open", lifted && "lift"]}
    style="--c:{inkVar(note.ink)};--i:{index};--settle-y:18px;--settle-s:0.94"
    role="button"
    tabindex="0"
    aria-label={`Open ${note.title || "Untitled"}`}
    data-note-id={note.id}
    onclick={onopen}
    {onkeydown}
    {onpointerdown}
>
    <NoteCardHead {note} large {menuOpen} {onmenu} />

    <div class="st-body">
        {#if todos.length > 0}
            <ul class="todo">
                {#each todos as item, i (i)}
                    <li class={{ done: item.checked }}>
                        <span class={["cb", item.checked && "on"]} aria-hidden="true">
                            {#if item.checked}
                                <Icon name="check" size={12} />
                            {/if}
                        </span>
                        <span class="truncate">{item.text}</span>
                    </li>
                {/each}
            </ul>
        {:else if note.snippet}
            <p>{note.snippet}</p>
        {/if}
    </div>

    <div class="st-foot">{when}</div>
</div>

<style>
    .sticky {
        position: relative;
        display: flex;
        flex-direction: column;
        min-width: 0;
        height: 184px;
        padding: 16px;
        border-radius: 18px;
        corner-shape: superellipse(1.3);
        overflow: hidden;
        cursor: pointer;
        background:
            radial-gradient(120% 70% at 0% 0%, color-mix(in oklab, var(--c) 17%, transparent), transparent 70%),
            var(--card);
        box-shadow:
            inset 0 1px 0 var(--card-rim),
            inset 0 0 0 1px var(--card-edge);
        transition:
            background-color 140ms var(--ease-fold),
            scale 160ms var(--ease-fold),
            box-shadow 160ms var(--ease-fold);
    }

    .sticky.lift {
        z-index: 2;
        scale: 1.03;
        box-shadow:
            inset 0 1px 0 var(--card-rim),
            var(--shadow-float);
        background:
            radial-gradient(120% 70% at 0% 0%, color-mix(in oklab, var(--c) 22%, transparent), transparent 70%),
            var(--glass-fallback);
    }

    .st-body {
        flex: 1;
        min-height: 0;
        margin-top: 8px;
        overflow: hidden;
        font: 400 var(--t-xs)/1.55 var(--font-sans);
        color: var(--ink-soft);
        mask-image: linear-gradient(180deg, black 70%, transparent);
    }

    .st-body p {
        margin: 0;
    }

    .todo {
        margin: 0;
        padding: 0;
        list-style: none;
    }

    .todo li {
        display: flex;
        align-items: center;
        gap: 8px;
        min-height: 22px;
    }

    .todo li.done span:last-child {
        color: var(--ink-muted);
        text-decoration: line-through;
        text-decoration-color: color-mix(in oklab, var(--ink) 30%, transparent);
    }

    .cb {
        display: grid;
        place-items: center;
        flex: none;
        width: 14px;
        height: 14px;
        border-radius: 5px;
        corner-shape: superellipse(1.3);
        box-shadow: inset 0 0 0 1.5px color-mix(in oklab, var(--ink) 34%, transparent);
    }

    .cb.on {
        background: var(--accent);
        box-shadow: none;
        color: var(--accent-ink);
    }

    .st-foot {
        margin-top: 8px;
        font: 400 var(--t-xs)/1 var(--font-sans);
        color: var(--ink-muted);
    }

    @media (hover: hover) {
        .sticky:hover {
            background:
                radial-gradient(120% 70% at 0% 0%, color-mix(in oklab, var(--c) 22%, transparent), transparent 70%),
                var(--card-hi);
        }
    }

    @media (prefers-reduced-motion: reduce) {
        .sticky {
            transition-duration: 1ms;
        }
    }

    :global(:root[data-calm="true"]) .sticky {
        transition-duration: 1ms;
    }
</style>
