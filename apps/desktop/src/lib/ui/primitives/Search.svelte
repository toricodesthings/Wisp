<script lang="ts">
    import type { Snippet } from "svelte";
    import type { HTMLInputAttributes } from "svelte/elements";
    import Icon from "../Icon.svelte";

    type Props = Omit<HTMLInputAttributes, "type" | "value" | "class"> & {
        value: string;
        label: string;
        input?: HTMLInputElement;
        class?: string;
        trailing?: Snippet;
    };
    let { value = $bindable(), label, input = $bindable(), class: place, trailing, ...rest }: Props = $props();
</script>

<label class={["search", place]}>
    <Icon name="search" size={14} />
    <input bind:this={input} type="search" aria-label={label} bind:value {...rest} />
    {@render trailing?.()}
</label>

<style>
    .search {
        position: relative;
        flex: 1;
        min-width: 0;
        display: flex;
        align-items: center;
        gap: 8px;
        height: 36px;
        padding: 0 12px;
        border-radius: 999px;
        background: var(--item);
        box-shadow: inset 0 0 0 1px var(--glass-edge);
        color: var(--ink-muted);
        font: 400 var(--t-sm)/1 var(--font-sans);
        cursor: text;
        transition:
            color 220ms var(--ease-fold),
            background-color 220ms var(--ease-fold),
            outline-color 180ms var(--ease-fold),
            outline-offset 300ms var(--ease-fold);
    }

    .search:focus-within {
        color: var(--accent);
        background: color-mix(in oklab, var(--ink) 10%, transparent);
        transition:
            color 220ms var(--ease-unfold),
            background-color 220ms var(--ease-unfold),
            outline-color 160ms ease-out,
            outline-offset 460ms var(--ease-unfold);
    }

    input {
        flex: 1;
        min-width: 0;
        height: 100%;
        background: transparent;
        border: 0;
        color: var(--ink);
        caret-color: var(--accent);
        font: inherit;
    }

    input::-webkit-search-cancel-button {
        appearance: none;
    }

    input::placeholder {
        color: var(--ink-muted);
    }

    @media (prefers-reduced-motion: reduce) {
        .search,
        .search:focus-within {
            transition: var(--still);
        }
    }

    :global(:root[data-calm="true"]) .search,
    :global(:root[data-calm="true"]) .search:focus-within {
        transition: var(--still);
    }
</style>
