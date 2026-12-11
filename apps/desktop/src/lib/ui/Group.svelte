<script lang="ts">
    import type { Snippet } from "svelte";
    import Icon from "./Icon.svelte";

    type Props = { label?: string; note?: string; children: Snippet };
    let { label, note, children }: Props = $props();
</script>

<section class="group">
    {#if label}
        <h3 class="micro group-label">{label}</h3>
    {/if}
    <div class="group-card">
        {@render children()}
    </div>
    {#if note}
        <p class="group-note">
            <Icon name="info" size={14} />
            <span>{note}</span>
        </p>
    {/if}
</section>

<style>
    .group {
        flex: none;
    }

    .group-label {
        margin: 0 0 8px;
        padding: 0 12px;
        font-weight: 500;
    }

    .group-card {
        display: flex;
        flex-direction: column;
        padding: 4px;
        border-radius: 16px;
        corner-shape: superellipse(1.3);
        background: var(--item);
        box-shadow: inset 0 0 0 1px var(--glass-edge);
    }

    .group-note {
        display: flex;
        gap: 8px;
        margin: 8px 0 0;
        padding: 0 12px;
        font-size: var(--t-xs);
        line-height: 1.4;
        color: var(--ink-muted);
    }

    .group-note :global(svg) {
        flex: none;
        margin-top: 2px;
        color: var(--accent);
    }

    .group-card :global(.pref-row) {
        position: relative;
        width: 100%;
        padding: 8px 12px;
        border-radius: 12px;
        justify-content: space-between;
        text-align: left;
    }

    :global([data-layout="vertical"]) .group-card :global(.pref-row) {
        padding: 8px 12px;
        gap: 12px;
    }

    .group-card > :global(.pref-row + .pref-row) {
        margin-top: 1px;
    }

    .group-card > :global(.pref-row + .pref-row)::before {
        content: "";
        position: absolute;
        top: -1px;
        left: 12px;
        right: 12px;
        height: 1px;
        background: var(--glass-edge);
        pointer-events: none;
    }

    .group-card > :global(.clickable:hover)::before,
    .group-card > :global(.clickable:hover + .pref-row)::before {
        opacity: 0;
    }

    .group-card :global(.clickable) {
        cursor: pointer;
    }

    @media (hover: hover) {
        .group-card :global(.clickable:hover) {
            background: var(--row-hover);
        }
    }

    .group-card :global(.t) {
        font-size: var(--t-sm);
        line-height: 1.3;
        color: var(--ink);
    }

    .group-card :global(.s) {
        font-size: var(--t-xs);
        color: var(--ink-muted);
        line-height: 1.45;
        margin-top: 4px;
    }
</style>
