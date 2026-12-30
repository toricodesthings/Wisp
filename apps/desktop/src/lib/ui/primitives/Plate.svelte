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
        border-radius: var(--plate-radius, var(--r-card));
        corner-shape: superellipse(1.3);
        background: var(--row-hover);
        opacity: 0;
        pointer-events: none;
        transition: opacity 140ms ease-out;
    }

    .plate.glide {
        transition:
            translate 200ms var(--ease-fold),
            width 200ms var(--ease-fold),
            height 200ms var(--ease-fold),
            opacity 140ms ease-out;
    }

    .plate.show {
        opacity: 1;
    }

    @media (prefers-reduced-motion: reduce) {
        .plate,
        .plate.glide {
            transition: var(--still);
        }
    }

    :global(:root[data-calm="true"]) .plate,
    :global(:root[data-calm="true"]) .plate.glide {
        transition: var(--still);
    }
</style>
