<script lang="ts">
    import Icon from "./Icon.svelte";

    let { left = false }: { left?: boolean } = $props();
</script>

<span class={["corner", left && "left"]} aria-hidden="true"><Icon name="arrowUpRight" size={14} /></span>

<style>
    .corner {
        position: absolute;
        top: 10px;
        right: 12px;
        z-index: 2;
        display: grid;
        place-items: center;
        color: var(--ink-muted);
        opacity: 0;
        translate: -2px 2px;
        pointer-events: none;
        transition:
            opacity 140ms ease-out,
            translate 160ms var(--ease-fold);
    }

    .corner.left {
        right: auto;
        left: 12px;
    }

    :global(button:focus-visible) + .corner {
        opacity: 1;
        translate: 0 0;
    }

    @media (hover: hover) {
        :global(button:hover) + .corner {
            opacity: 1;
            translate: 0 0;
        }
    }

    @media (prefers-reduced-motion: reduce) {
        .corner {
            transition-duration: 1ms;
        }
    }

    :global(:root[data-calm="true"]) .corner {
        transition-duration: 1ms;
    }
</style>
