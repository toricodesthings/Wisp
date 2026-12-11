<script lang="ts">
    import type { Snippet } from "svelte";

    type Props = { title: string; children?: Snippet };
    let { title, children }: Props = $props();
</script>

<header class="card-head">
    <h3>{title}</h3>
    {@render children?.()}
</header>

<style>
    .card-head {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 12px;
        height: 24px;
        flex: none;
    }

    h3 {
        margin: 0;
        font: 600 var(--t-sm)/1 var(--font-display);
        letter-spacing: 0;
        color: var(--ink);
    }

    .card-head > :global(:not(h3)) {
        font: 400 var(--t-xs)/1 var(--font-sans);
        color: var(--ink-muted);
        font-variant-numeric: tabular-nums;
        white-space: nowrap;
    }
</style>
