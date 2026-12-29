<script lang="ts">
    import type { ScrollRail } from "./finance/scrollRail.svelte.ts";

    let { rail }: { rail: ScrollRail } = $props();
</script>

{#if rail.thumbHeight > 0}
    <div class="scroll-rail" aria-hidden="true">
        <div
            class={["scroll-thumb", rail.scrolling && "active"]}
            style:height="{rail.thumbHeight}px"
            style:transform="translateY({rail.thumbTop}px)"
        ></div>
    </div>
{/if}

<style>
    .scroll-rail {
        position: absolute;
        top: var(--rail-top, 4px);
        right: 0;
        bottom: var(--rail-bottom, 6px);
        width: 3px;
        border-radius: 999px;
        background: color-mix(in oklab, var(--ink) 6%, transparent);
        pointer-events: none;
    }

    .scroll-thumb {
        width: 100%;
        border-radius: 999px;
        background: color-mix(in oklab, var(--ink-muted) 48%, transparent);
        transition: background-color 180ms var(--ease-fold);
    }

    .scroll-thumb.active {
        background: color-mix(in oklab, var(--accent) 55%, var(--ink-muted));
    }
    @media (prefers-reduced-motion: reduce) {
        .scroll-thumb {
            transition-duration: 1ms;
        }
    }

    :global(:root[data-calm="true"]) .scroll-thumb {
        transition-duration: 1ms;
    }
</style>
