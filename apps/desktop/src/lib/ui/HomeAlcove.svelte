<script lang="ts">
    import HitArea from "./primitives/HitArea.svelte";
    import type { Snippet } from "svelte";
    import CornerLink from "./CornerLink.svelte";
    import Skeleton from "./primitives/Skeleton.svelte";

    type Props = {
        side: "l" | "r";
        wash?: string;
        washActive?: boolean;
        stale?: boolean;
        label?: string;
        onclick?: () => void;
        backdrop?: Snippet;
        dial?: Snippet;
        pending?: boolean;
        children: Snippet;
    };
    let {
        side,
        wash,
        washActive = false,
        stale = false,
        label,
        onclick,
        backdrop,
        dial,
        pending = false,
        children,
    }: Props = $props();
</script>

<div
    class={["alcove", side, washActive && "washed", stale && "stale", onclick && !pending && "interactive"]}
    style:--alcove-wash={wash}
    style:--wash-x={side === "l" ? "22%" : "78%"}
>
    {@render backdrop?.()}
    {#if onclick && !pending}
        <HitArea class="alcove-hit" aria-label={label} {onclick} />
        <CornerLink left={side === "r"} />
    {/if}
    {#if pending || dial}
        <div class="dial-slot">
            {#if pending}<Skeleton w={68} h={68} r={999} />{:else}{@render dial?.()}{/if}
        </div>
    {/if}
    <div class={["copy", !pending && !dial && "full"]}>{@render children()}</div>
</div>

<style>
    .alcove {
        position: relative;
        height: 118px;
        padding: 0 16px;
        border-radius: var(--r-card);
        corner-shape: superellipse(1.3);
        display: flex;
        align-items: center;
        gap: 12px;
        overflow: hidden;
        isolation: isolate;
        --alcove-base: color-mix(in oklab, var(--ink) 4.2%, transparent);
        --alcove-wash-op: 12%;
        background: var(--alcove-base);
        box-shadow: var(--rim-card);
        transition:
            box-shadow 140ms var(--ease-fold),
            scale 100ms var(--ease-fold);
    }

    .alcove.washed {
        background:
            radial-gradient(
                88% 95% at var(--wash-x, 22%) 50%,
                color-mix(in oklab, var(--alcove-wash, var(--accent)) var(--alcove-wash-op), transparent),
                transparent 73%
            ),
            var(--alcove-base);
    }

    .alcove.r {
        flex-direction: row-reverse;
        text-align: right;
    }

    .alcove :global(.alcove-hit) {
        z-index: 1;
    }

    @media (hover: hover) {
        .alcove.interactive:has(:global(.alcove-hit:hover)) {
            box-shadow: var(--rim-hover);
        }
    }

    .alcove.interactive:has(:global(.alcove-hit:active)) {
        scale: 0.99;
    }

    @media (prefers-color-scheme: light) {
        .alcove {
            --alcove-base: color-mix(in oklab, white 48%, transparent);
            --alcove-wash-op: 10%;
        }
    }

    .dial-slot {
        position: relative;
        z-index: 2;
        width: 68px;
        height: 68px;
        flex: none;
        display: grid;
        place-items: center;
    }

    .copy {
        position: relative;
        z-index: 2;
        display: flex;
        flex-direction: column;
        gap: 4px;
        min-width: 0;
    }

    .alcove.interactive .dial-slot,
    .alcove.interactive .copy {
        pointer-events: none;
    }

    .alcove.r .copy {
        align-items: flex-end;
    }

    .alcove .copy.full {
        flex: 1;
        gap: 12px;
        align-items: stretch;
    }

    .stale .dial-slot,
    .stale .copy {
        opacity: 0.58;
    }

    @media (prefers-reduced-motion: reduce) {
        .alcove {
            transition: var(--still);
        }
    }

    :global(:root[data-calm="true"]) .alcove {
        transition: var(--still);
    }
</style>
