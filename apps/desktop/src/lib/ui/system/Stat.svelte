<script lang="ts">
    import type { Snippet } from "svelte";
    import DialHalo from "../DialHalo.svelte";
    import Icon from "../Icon.svelte";
    import type { IconName } from "../icons.ts";

    type Props = {
        icon: IconName;
        color: string;
        figure: string;
        unit?: string;
        tone?: string;
        ring?: boolean;
        children: Snippet;
    };
    let { icon, color, figure, unit, tone, ring = false, children }: Props = $props();
</script>

<div class={["stat", ring && "ring"]}>
    <DialHalo {color} pct="36%" dayPct="20%" size={36}>
        <span style:color><Icon name={icon} size={20} /></span>
    </DialHalo>
    <div class="text">
        <b style:color={tone}
            >{figure}{#if unit}<small>{unit}</small>{/if}</b
        >
        <span class="line">{@render children()}</span>
    </div>
</div>

<style>
    .stat {
        display: flex;
        align-items: center;
        gap: 8px;
        white-space: nowrap;
    }

    .ring :global(.halo) {
        border-radius: 999px;
        box-shadow: 0 0 0 2px var(--accent);
    }

    .stat :global(.halo) {
        transition: box-shadow 300ms var(--ease-unfold);
    }

    @media (prefers-reduced-motion: reduce) {
        .stat :global(.halo) {
            transition-duration: 1ms;
        }
    }

    :global(:root[data-calm="true"]) .stat :global(.halo) {
        transition-duration: 1ms;
    }

    .text {
        display: flex;
        flex-direction: column;
        gap: 4px;
    }

    b {
        font: 500 18px/1 var(--font-display);
        font-variant-numeric: tabular-nums;
    }

    small {
        font-size: 12px;
        color: var(--ink-muted);
        font-weight: 400;
        margin-left: 2px;
    }

    .line {
        font: 400 11px/1 var(--font-sans);
        color: var(--ink-muted);
    }
</style>
