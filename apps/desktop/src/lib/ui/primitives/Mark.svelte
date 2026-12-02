<script lang="ts">
    import type { Glide } from "./glide.svelte.ts";

    let { glide }: { glide: Pick<Glide<string>, "mark" | "on"> } = $props();
</script>

{#if glide.mark}
    <span
        class={["mark", glide.on && "on"]}
        style:translate="{glide.mark.x}px 0"
        style:width="{glide.mark.w}px"
        aria-hidden="true"
    ></span>
{/if}

<style>
    .mark {
        position: absolute;
        top: var(--mark-inset);
        bottom: var(--mark-inset);
        left: 0;
        border-radius: var(--mark-radius, 999px);
        corner-shape: var(--mark-corner, round);
        background: color-mix(in oklab, var(--ink) 12%, transparent);
        box-shadow: inset 0 1px 0 color-mix(in oklab, white 10%, transparent);
        pointer-events: none;
    }

    .mark.on {
        transition:
            translate 460ms var(--ease-unfold),
            width 460ms var(--ease-unfold);
    }

    @media (prefers-reduced-motion: reduce) {
        .mark.on {
            transition-duration: 1ms;
        }
    }

    :global(:root[data-calm="true"]) .mark.on {
        transition-duration: 1ms;
    }
</style>
