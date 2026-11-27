<script lang="ts">
    import type { Snippet } from "svelte";
    import type { Layout } from "../settings.ts";

    type Props = {
        layout: Layout;
        wash?: string | null;
        left: Snippet;
        center: Snippet;
        right: Snippet;
    };
    let { layout, wash = null, left, center, right }: Props = $props();
</script>

<div class={["bar", layout, wash && "tinted"]} style:--cover={wash ?? undefined}>
    {#if layout === "horizon"}
        <div class="slot-left">{@render left()}</div>
        <div class="slot-center">{@render center()}</div>
        <div class="slot-right">{@render right()}</div>
    {:else}
        <div class="slot-left">{@render left()}</div>
        <div class="slot-right">{@render right()}</div>
        <div class="slot-center">{@render center()}</div>
    {/if}
</div>

<style>
    .bar {
        position: relative;
        width: 100%;
        border-radius: 20px;
        corner-shape: superellipse(1.3);
        background: color-mix(in oklab, var(--item) 70%, transparent);
        box-shadow: inset 0 1px 0 color-mix(in oklab, white 7%, transparent);
    }

    .bar.horizon {
        height: 60px;
        display: grid;
        grid-template-columns: 1fr auto 1fr;
        align-items: center;
        gap: 16px;
        padding: 0 12px;
    }

    .bar.horizon.tinted {
        background:
            radial-gradient(55% 160% at 6% 50%, color-mix(in oklab, var(--cover) 20%, transparent), transparent 70%),
            color-mix(in oklab, var(--item) 70%, transparent);
    }

    .bar.vertical {
        padding: 16px 16px 14px;
        display: flex;
        flex-direction: column;
        align-items: center;
    }

    .bar.vertical.tinted {
        background:
            radial-gradient(90% 120% at 50% 0%, color-mix(in oklab, var(--cover) 18%, transparent), transparent 70%),
            color-mix(in oklab, var(--item) 70%, transparent);
    }

    .slot-left {
        position: relative;
        display: flex;
        align-items: center;
        min-width: 0;
    }

    .bar.vertical .slot-left {
        justify-content: center;
    }

    .slot-center {
        display: flex;
        align-items: center;
        justify-content: center;
        gap: 10px;
    }

    .bar.vertical .slot-center {
        margin-top: 12px;
        gap: 14px;
    }

    .slot-right {
        display: flex;
        align-items: center;
        justify-content: flex-end;
        gap: 10px;
        font-size: 11.5px;
        color: var(--ink-muted);
        font-variant-numeric: tabular-nums;
    }

    .bar.vertical .slot-right {
        width: 100%;
        display: grid;
        grid-template-columns: 36px 1fr 36px;
        margin-top: 14px;
    }
</style>
