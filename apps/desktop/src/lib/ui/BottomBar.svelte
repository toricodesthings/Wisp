<script lang="ts">
    import type { Snippet } from "svelte";
    import type { Layout } from "../settings.ts";

    type Props = {
        layout: Layout;
        wash?: string | null;
        cols?: "playing" | "idle";
        popover?: Snippet;
        left: Snippet;
        center: Snippet;
        right: Snippet;
    };
    let { layout, wash = null, cols = "playing", popover, left, center, right }: Props = $props();
</script>

{#if layout === "horizon"}
    <div class="hm-wrap">
        {@render popover?.()}
        <div class={["bar horizon", cols, wash && "tinted"]} style:--cover={wash ?? undefined}>
            <div class="slot-left">{@render left()}</div>
            <div class="slot-center">{@render center()}</div>
            <div class="slot-right">{@render right()}</div>
        </div>
    </div>
{:else}
    <div class={["bar vertical", wash && "tinted"]} style:--cover={wash ?? undefined}>
        <div class="slot-left">{@render left()}</div>
        <div class="slot-right">{@render right()}</div>
        <div class="slot-center">{@render center()}</div>
    </div>
{/if}

<style>
    .hm-wrap {
        position: relative;
        width: 100%;
    }

    .bar {
        position: relative;
        width: 100%;
        border-radius: 20px;
        corner-shape: superellipse(1.3);
        background: color-mix(in oklab, var(--item) 70%, transparent);
        box-shadow: inset 0 1px 0 color-mix(in oklab, white 7%, transparent);
    }

    .bar.horizon {
        --hb-base: color-mix(in oklab, var(--ink) 4.2%, transparent);
        --hb-idle-op: 7%;
        --hb-wash-op: 16%;
        height: 64px;
        border-radius: 22px;
        overflow: hidden;
        display: grid;
        grid-template-columns: 200px minmax(0, 1fr) 200px;
        align-items: center;
        gap: 14px;
        padding: 0 14px 0 12px;
        background:
            radial-gradient(
                48% 170% at 50% 50%,
                color-mix(in oklab, var(--accent) var(--hb-idle-op), transparent),
                transparent 72%
            ),
            var(--hb-base);
        box-shadow:
            inset 0 1px 0 color-mix(in oklab, white 11%, transparent),
            inset 0 0 0 1px color-mix(in oklab, white 3.2%, transparent);
    }

    .bar.horizon.idle {
        grid-template-columns: 196px minmax(0, 1fr) 196px;
        padding: 0 16px 0 12px;
    }

    .bar.horizon.tinted {
        background:
            radial-gradient(
                56% 180% at 8% 50%,
                color-mix(in oklab, var(--cover) var(--hb-wash-op), transparent),
                transparent 72%
            ),
            var(--hb-base);
    }

    @media (prefers-color-scheme: light) {
        .bar.horizon {
            --hb-base: color-mix(in oklab, white 48%, transparent);
            --hb-idle-op: 5%;
            --hb-wash-op: 12%;
            box-shadow:
                inset 0 1px 0 color-mix(in oklab, white 90%, transparent),
                inset 0 0 0 1px var(--row-hover);
        }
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
        gap: 8px;
        min-width: 0;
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
