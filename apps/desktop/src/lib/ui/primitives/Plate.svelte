<script lang="ts">
    import type { HoverPlate } from "./hover.svelte.ts";

    let { hover }: { hover: HoverPlate } = $props();
</script>

<span
    class={["plate", hover.show && "show", hover.glide && "glide"]}
    style:translate="{hover.plate.x}px {hover.plate.y}px"
    style:width="{hover.plate.w}px"
    style:height="{hover.plate.h}px"
    aria-hidden="true"
></span>

<style>
    .plate {
        position: absolute;
        top: 0;
        left: 0;
        border-radius: var(--plate-radius, 18px);
        corner-shape: superellipse(1.3);
        background: var(--row-hover);
        opacity: 0;
        pointer-events: none;
        transition: opacity 140ms ease;
    }

    .plate.glide {
        transition:
            translate 200ms cubic-bezier(0.23, 1, 0.32, 1),
            width 200ms cubic-bezier(0.23, 1, 0.32, 1),
            height 200ms cubic-bezier(0.23, 1, 0.32, 1),
            opacity 140ms ease;
    }

    .plate.show {
        opacity: 1;
    }

    @media (prefers-reduced-motion: reduce) {
        .plate,
        .plate.glide {
            transition-duration: 1ms;
        }
    }

    :global(:root[data-calm="true"]) .plate,
    :global(:root[data-calm="true"]) .plate.glide {
        transition-duration: 1ms;
    }
</style>
