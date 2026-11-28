<script lang="ts">
    import type { Snippet } from "svelte";

    type Props = { sky?: string; size?: number; children: Snippet };
    let { sky = "var(--sky-calm)", size = 40, children }: Props = $props();
</script>

<div class="halo" style:--sky={sky} style:width="{size}px" style:height="{size}px">
    {@render children()}
</div>

<style>
    .halo {
        position: relative;
        display: grid;
        place-items: center;
        flex: none;
        color: color-mix(in oklab, var(--sky) 70%, var(--ink));
        filter: drop-shadow(0 0 10px color-mix(in oklab, var(--sky) 45%, transparent));
        transition: color 450ms ease-out;
    }

    /* The halo spills past the orb so the icon reads as lit sky, not a boxed badge. */
    .halo::before {
        content: "";
        position: absolute;
        inset: -14px;
        z-index: -1;
        border-radius: 999px;
        background: radial-gradient(
            circle closest-side,
            color-mix(in oklab, var(--sky) 34%, transparent),
            color-mix(in oklab, var(--sky) 12%, transparent) 62%,
            transparent
        );
    }

    @media (prefers-reduced-motion: reduce) {
        .halo {
            transition-duration: 1ms;
        }
    }

    :global(:root[data-calm="true"]) .halo {
        transition-duration: 1ms;
    }
</style>
