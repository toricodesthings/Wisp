<script lang="ts">
    import Skeleton from "../primitives/Skeleton.svelte";

    type Props = {
        items: readonly { k: string; v: string | number; pending?: boolean }[];
        /** Skeleton width while a value is pending. */
        skeleton: string;
        gap?: number;
        /** A scrubbed chart point is showing, so the keys brighten. */
        scrub?: boolean;
    };
    let { items, skeleton, gap = 8, scrub = false }: Props = $props();
</script>

<div class={["stat-row", scrub && "scrub"]} style:--cols={items.length} style:gap="{gap}px">
    {#each items as item (item.k)}
        <div class="stat-cell">
            <span class="stat-k caption">{item.k}</span>
            <span class="stat-v">
                {#if item.pending}<Skeleton w={skeleton} />{:else}{item.v}{/if}
            </span>
        </div>
    {/each}
</div>

<style>
    .stat-row {
        display: grid;
        grid-template-columns: repeat(var(--cols), 1fr);
        padding-top: 12px;
        border-top: 1px solid var(--card-edge);
    }

    .stat-cell {
        display: flex;
        flex-direction: column;
        gap: 4px;
    }

    .scrub .stat-k {
        color: var(--ink-soft);
    }

    .stat-v {
        font: 500 var(--t-xs)/1 var(--font-sans);
        font-variant-numeric: tabular-nums;
        color: var(--ink);
    }
</style>
