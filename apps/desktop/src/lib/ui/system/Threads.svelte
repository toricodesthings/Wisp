<script lang="ts">
    type Props = { threads: readonly number[]; cores: number };
    let { threads, cores }: Props = $props();
</script>

<div class="threads" role="img" aria-label="{cores} cores, {threads.length} threads">
    {#each threads as t, i (i)}
        <span><s style:height="{t}%"></s></span>
    {/each}
</div>
<div class="foot">{cores} cores · {threads.length} threads</div>

<style>
    .threads {
        height: 96px;
        display: grid;
        grid-auto-flow: column;
        grid-auto-columns: 1fr;
        gap: 4px;
    }

    span {
        position: relative;
        border-radius: 6px;
        corner-shape: superellipse(1.3);
        background: color-mix(in oklab, var(--ink) 5%, transparent);
        overflow: hidden;
    }

    s {
        position: absolute;
        inset: auto 0 0 0;
        border-radius: 6px;
        background: linear-gradient(180deg, var(--accent), color-mix(in oklab, var(--accent) 34%, transparent));
        box-shadow: inset 0 1px 0 color-mix(in oklab, white 40%, transparent);
        transition: height 600ms var(--ease-fold);
    }

    .foot {
        margin-top: 8px;
        font: 500 var(--t-xs)/1 var(--font-display);
        color: var(--ink-muted);
    }
    @media (prefers-reduced-motion: reduce) {
        s {
            transition: var(--still);
        }
    }

    :global(:root[data-calm="true"]) s {
        transition: var(--still);
    }
</style>
