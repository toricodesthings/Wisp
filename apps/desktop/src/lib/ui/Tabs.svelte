<script lang="ts" generics="T extends string">
    import Icon from "./Icon.svelte";
    import type { IconName } from "./icons.ts";

    type Props = {
        items: { id: T; label: string; icon: IconName }[];
        active?: T;
        size: "sm" | "md";
        onselect: (id: T) => void;
        onlook?: (x: number | null, y?: number) => void;
    };
    let { items, active, size, onselect, onlook }: Props = $props();

    let hovered = $state<T | null>(null);
    let mark = $state<{ x: number; w: number } | null>(null);
    let glide = $state(false);
    const shown = $derived(hovered ?? active);
    const els: Partial<Record<T, HTMLButtonElement>> = {};

    function measure() {
        const el = active && els[active];
        mark = el ? { x: el.offsetLeft, w: el.offsetWidth } : null;
    }

    $effect(() => {
        void active;
        measure();
    });

    function track(id: T, el: HTMLButtonElement) {
        els[id] = el;
        const observer = new ResizeObserver(measure);
        observer.observe(el);
        // First placement lands without sliding in from the edge.
        requestAnimationFrame(() => (glide = true));
        return () => {
            observer.disconnect();
            delete els[id];
        };
    }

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

<div class={["tabs", size]}>
    {#if mark}
        <span
            class={["mark", glide && "glide"]}
            style:translate="{mark.x}px 0"
            style:width="{mark.w}px"
            aria-hidden="true"
        ></span>
    {/if}
    {#each items as item (item.id)}
        <button
            type="button"
            class={["tab", active === item.id && "on"]}
            data-page-tab={item.id}
            aria-current={active === item.id ? "page" : undefined}
            {@attach (el) => track(item.id, el)}
            onclick={() => onselect(item.id)}
            onpointerenter={(e) => enter(item.id, e.currentTarget)}
            onpointerleave={leave}
            onfocus={(e) => enter(item.id, e.currentTarget)}
            onblur={leave}
        >
            <Icon name={item.icon} size={size === "sm" ? 15 : 16} />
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
    }

    .mark {
        position: absolute;
        top: 2px;
        bottom: 2px;
        left: 0;
        border-radius: 999px;
        background: color-mix(in oklab, var(--ink) 11%, transparent);
        box-shadow: inset 0 1px 0 color-mix(in oklab, white 10%, transparent);
        pointer-events: none;
    }

    .mark.glide {
        transition:
            translate 460ms var(--ease-unfold),
            width 460ms var(--ease-unfold);
    }

    .tab {
        position: relative;
        display: inline-flex;
        align-items: center;
        height: 26px;
        padding: 0 5.5px;
        border-radius: 999px;
        color: var(--ink-muted);
        font: 500 12.5px/1 var(--font-display);
        cursor: pointer;
        transition: color 160ms ease;
    }

    .md .tab {
        height: 28px;
        padding: 0 6px;
    }

    .tab.on,
    .tab:hover,
    .tab:focus-visible {
        color: var(--ink);
    }

    .tab:not(.on):hover {
        background: var(--row-hover);
    }

    .label {
        display: grid;
        grid-template-columns: 0fr;
        overflow: hidden;
        opacity: 0;
        transition:
            grid-template-columns 380ms var(--ease-fold),
            opacity 180ms ease;
    }

    .label.open {
        grid-template-columns: 1fr;
        opacity: 1;
        transition:
            grid-template-columns 420ms var(--ease-unfold),
            opacity 260ms ease 80ms;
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
        .mark.glide,
        .label,
        .label.open {
            transition-duration: 1ms;
        }
    }

    :global(:root[data-calm="true"]) .mark.glide,
    :global(:root[data-calm="true"]) .label,
    :global(:root[data-calm="true"]) .label.open {
        transition-duration: 1ms;
    }
</style>
