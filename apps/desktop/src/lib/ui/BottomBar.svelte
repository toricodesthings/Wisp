<script lang="ts">
    import type { Snippet } from "svelte";
    import type { Layout } from "../settings.ts";
    import CornerLink from "./CornerLink.svelte";

    type Props = {
        layout: Layout;
        wash?: string | null;
        cols?: "playing" | "idle";
        popover?: Snippet;
        left: Snippet;
        center: Snippet;
        right: Snippet;
        onopen?: () => void;
    };
    let { layout, wash = null, cols = "playing", popover, left, center, right, onopen }: Props = $props();
</script>

{#if layout === "horizon"}
    <div class="hm-wrap">
        {@render popover?.()}
        <div class={["bar horizon", cols, wash && "tinted", onopen && "linked"]} style:--cover={wash ?? undefined}>
            {#if onopen}
                <button type="button" class="bar-hit" aria-label="Open Music" onclick={onopen}></button><CornerLink />
            {/if}
            <div class="slot-left">{@render left()}</div>
            <div class="slot-center">{@render center()}</div>
            <div class="slot-right">{@render right()}</div>
        </div>
    </div>
{:else}
    <div class={["bar vertical", wash && "tinted", onopen && "linked"]} style:--cover={wash ?? undefined}>
        {#if onopen}
            <button type="button" class="bar-hit" aria-label="Open Music" onclick={onopen}></button><CornerLink />
        {/if}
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
        border-radius: 18px;
        corner-shape: superellipse(1.3);
        background: color-mix(in oklab, var(--item) 70%, transparent);
        box-shadow: inset 0 1px 0 color-mix(in oklab, white 7%, transparent);
    }

    .bar.horizon {
        --hb-base: color-mix(in oklab, var(--ink) 4.2%, transparent);
        --hb-idle-op: 7%;
        --hb-wash-op: 16%;
        height: 64px;
        border-radius: 18px;
        overflow: hidden;
        display: grid;
        grid-template-columns: 200px minmax(0, 1fr) 200px;
        align-items: center;
        gap: 12px;
        padding: 0 12px;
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
        padding: 0 12px;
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

    @media (hover: hover) {
        .bar.linked:has(.bar-hit:hover) {
            box-shadow: var(--rim-hover);
        }
    }

    .bar.linked:has(.bar-hit:active) {
        scale: 0.99;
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

    .bar.linked {
        transition:
            box-shadow 140ms var(--ease-fold),
            scale 100ms var(--ease-fold);
    }

    .bar-hit {
        position: absolute;
        inset: 0;
        z-index: 0;
        border-radius: inherit;
        cursor: pointer;
    }

    .bar.linked .slot-left,
    .bar.linked .slot-center,
    .bar.linked .slot-right {
        position: relative;
        z-index: 1;
        pointer-events: none;
    }

    .bar.linked :global(:is(button:not(.bar-hit), input, a, [role="slider"], .vol-strip)) {
        pointer-events: auto;
    }

    @media (prefers-reduced-motion: reduce) {
        .bar.linked {
            transition-duration: 1ms;
        }
    }

    :global(:root[data-calm="true"]) .bar.linked {
        transition-duration: 1ms;
    }

    .bar.vertical {
        padding: 16px;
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

    .bar.horizon .slot-center {
        gap: 8px;
    }

    .bar.vertical .slot-center {
        margin-top: 12px;
        gap: 12px;
    }

    .slot-right {
        display: flex;
        align-items: center;
        justify-content: flex-end;
        gap: 8px;
        font-size: var(--t-xs);
        color: var(--ink-muted);
        font-variant-numeric: tabular-nums;
    }

    .bar.vertical .slot-right {
        width: 100%;
        display: grid;
        grid-template-columns: 36px 1fr 36px;
        margin-top: 12px;
    }
</style>
