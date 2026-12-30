<script lang="ts" generics="T extends string">
    import Icon from "../Icon.svelte";
    import type { IconName } from "../icons.ts";
    import { arrowStep } from "./arrows.ts";
    import { Glide } from "./glide.svelte.ts";
    import Mark from "./Mark.svelte";

    type Props = {
        items: readonly {
            id: T;
            label: string;
            icon?: IconName;
            swatch?: string;
            dot?: string;
            running?: boolean;
            hot?: boolean;
        }[];
        value: T;
        label: string;
        size?: "xs" | "sm";
        /** Shows the label of the chosen item only; the others keep their icon. */
        compact?: boolean;
        onchange: (id: T) => void;
    };
    let { items, value, label, size = "sm", compact = false, onchange }: Props = $props();

    const glide = new Glide<T>(
        () => label,
        () => value,
    );

    function onkeydown(e: KeyboardEvent) {
        const next = arrowStep(
            e,
            items.map((i) => i.id),
            value,
        );
        if (!next) return;
        onchange(next);
        (e.currentTarget as HTMLElement).querySelector<HTMLElement>(`[data-id="${next}"]`)?.focus();
    }
</script>

<div class={["seg", size]} role="radiogroup" aria-label={label} tabindex="-1" {onkeydown} {@attach glide.attach}>
    <Mark {glide} />
    {#each items as item (item.id)}
        {const on = $derived(!!(item.running || item.hot) && value !== item.id)}
        {const bare = $derived(compact && !!item.icon && value !== item.id)}
        <button
            type="button"
            role="radio"
            class={["item", item.swatch && "swatch-item"]}
            data-id={item.id}
            aria-label={item.swatch || bare ? item.label : undefined}
            aria-checked={value === item.id}
            tabindex={value === item.id ? 0 : -1}
            {@attach glide.track(item.id)}
            onclick={() => onchange(item.id)}
        >
            {#if item.swatch}
                <span class="swatch bead" style="--c:{item.swatch}" aria-hidden="true"></span>
            {:else}
                {#if item.dot}
                    <span class="dot bead" style="--c:{item.dot}" aria-hidden="true"></span>
                {:else if item.icon}
                    <Icon name={item.icon} size={15} />
                {/if}
                {#if !bare}<span class="lbl">{item.label}</span>{/if}
            {/if}
            <i
                class={["run", item.hot && "hot"]}
                data-on={on}
                role={on ? "img" : undefined}
                aria-label={on ? (item.hot ? "Running hot" : "running") : undefined}
                aria-hidden={on ? undefined : true}
            ></i>
        </button>
    {/each}
</div>

<style>
    .seg {
        --mark-inset: 4px;
        position: relative;
        display: inline-flex;
        padding: 4px;
        gap: 2px;
        border-radius: 999px;
        background: var(--item);
    }

    .sm {
        height: 36px;
    }

    .xs {
        height: 32px;
    }

    .item {
        position: relative;
        display: inline-flex;
        align-items: center;
        gap: 8px;
        padding: 0 12px;
        border-radius: 999px;
        font-family: var(--font-sans);
        font-size: var(--t-xs);
        color: var(--ink-muted);
        cursor: pointer;
        transition:
            color 140ms var(--ease-fold),
            background-color 140ms var(--ease-fold),
            scale 160ms var(--ease-fold);
    }

    .swatch-item {
        padding: 0 9px;
    }

    .swatch {
        width: 9px;
        height: 9px;
    }

    .lbl {
        max-width: 132px;
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
    }

    .xs .item {
        padding: 0 8px;
    }

    .item[aria-checked="true"] {
        color: var(--ink);
    }

    .item[aria-checked="true"] :global(svg) {
        color: var(--accent);
    }

    @media (hover: hover) {
        .item:hover {
            color: var(--ink);
        }

        .item[aria-checked="false"]:hover {
            background: var(--row-hover);
        }
    }

    .run {
        position: absolute;
        inset-inline-end: 4px;
        top: 4px;
        width: 6px;
        height: 6px;
        border-radius: 999px;
        background: var(--accent);
        box-shadow: 0 0 0 2px color-mix(in oklab, var(--accent) 28%, transparent);
        opacity: 0;
        scale: 0.5;
        transition:
            opacity 160ms ease-out,
            scale 360ms var(--ease-unfold);
    }

    .run[data-on="true"] {
        opacity: 1;
        scale: 1;
    }

    .run.hot {
        background: var(--sys-hot);
        box-shadow: 0 0 0 2px color-mix(in oklab, var(--sys-hot) 28%, transparent);
    }

    @media (prefers-reduced-motion: reduce) {
        .item,
        .run {
            transition: var(--still);
        }
    }

    :global(:root[data-calm="true"]) .item,
    :global(:root[data-calm="true"]) .run {
        transition: var(--still);
    }
</style>
