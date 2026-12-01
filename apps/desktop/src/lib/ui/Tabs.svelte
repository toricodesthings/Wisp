<script lang="ts" generics="T extends string">
    import Icon from "./Icon.svelte";
    import type { IconName } from "./icons.ts";
    import { Glide } from "./primitives/glide.svelte.ts";
    import Mark from "./primitives/Mark.svelte";

    type Props = {
        items: { id: T; label: string; icon: IconName }[];
        active?: T;
        size: "sm" | "md";
        onselect: (id: T) => void;
        onlook?: (x: number | null, y?: number) => void;
    };
    let { items, active, size, onselect, onlook }: Props = $props();

    let hovered = $state<T | null>(null);
    const shown = $derived(hovered ?? active);
    const glide = new Glide<T>(
        () => "pages",
        () => active,
    );

    function enter(id: T, el: HTMLElement) {
        hovered = id;
        const r = el.getBoundingClientRect();
        onlook?.(r.left + r.width / 2, r.top + r.height / 2);
    }

    function leave() {
        hovered = null;
        onlook?.(null);
    }
</script>

<div class={["tabs", size]} {@attach glide.attach}>
    <Mark {glide} />
    {#each items as item (item.id)}
        <button
            type="button"
            class={["tab", active === item.id && "on"]}
            data-page-tab={item.id}
            aria-current={active === item.id ? "page" : undefined}
            {@attach glide.track(item.id)}
            onclick={() => onselect(item.id)}
            onpointerenter={(e) => enter(item.id, e.currentTarget)}
            onpointerleave={leave}
            onfocus={(e) => enter(item.id, e.currentTarget)}
            onblur={leave}
        >
            <Icon name={item.icon} size={size === "sm" ? 18 : 19} />
            <span class={["label", shown === item.id && "open"]}
                ><span><span class="text">{item.label}</span></span></span
            >
        </button>
    {/each}
</div>

<style>
    .tabs {
        position: relative;
        display: flex;
        align-items: center;
        gap: 2px;
        padding: 2px;
        border-radius: 999px;
        background: color-mix(in oklab, var(--ink) 4%, transparent);
        box-shadow: inset 0 0 0 1px var(--glass-edge);
        --mark-inset: 2px;
    }

    .tab {
        position: relative;
        display: inline-flex;
        align-items: center;
        height: 34px;
        padding: 0 8px;
        border-radius: 999px;
        color: var(--ink-muted);
        font: 500 14px/1 var(--font-display);
        cursor: pointer;
        transition:
            color 160ms var(--ease-fold),
            background-color 160ms var(--ease-fold);
    }

    .md .tab {
        height: 36px;
        padding: 0 8.5px;
    }

    .tab.on,
    .tab:hover,
    .tab:focus-visible {
        color: var(--ink);
    }

    @media (hover: hover) {
        .tab:not(.on):hover {
            background: var(--row-hover);
        }
    }

    .label {
        display: grid;
        grid-template-columns: 0fr;
        overflow: hidden;
        opacity: 0;
        transition:
            grid-template-columns 380ms var(--ease-fold),
            opacity 180ms ease-out;
    }

    .label.open {
        grid-template-columns: 1fr;
        opacity: 1;
        transition:
            grid-template-columns 420ms var(--ease-unfold),
            opacity 260ms ease-out 80ms;
    }

    .label > span {
        min-width: 0;
    }

    .text {
        display: block;
        padding: 0 4px 0 6px;
        white-space: nowrap;
    }

    @media (prefers-reduced-motion: reduce) {
        .label,
        .label.open {
            transition-duration: 1ms;
        }
    }

    :global(:root[data-calm="true"]) .label,
    :global(:root[data-calm="true"]) .label.open {
        transition-duration: 1ms;
    }
</style>
