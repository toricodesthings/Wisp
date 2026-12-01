<script lang="ts">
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
        <button type="button" class="alcove-hit" aria-label={label} {onclick}></button>
        <CornerLink left={side === "r"} />
    {/if}
    <div class="dial-slot">
        {#if pending}<Skeleton w={68} h={68} r={999} />{:else}{@render dial?.()}{/if}
    </div>
    <div class="copy">{@render children()}</div>
</div>

<style>
    .alcove {
        position: relative;
        height: 118px;
        padding: 0 16px;
        border-radius: 22px;
        corner-shape: superellipse(1.3);
        display: flex;
        align-items: center;
        gap: 12px;
        overflow: hidden;
        isolation: isolate;
        background: color-mix(in oklab, var(--ink) 4.2%, transparent);
        box-shadow:
            inset 0 1px 0 color-mix(in oklab, white 11%, transparent),
            inset 0 0 0 1px color-mix(in oklab, white 3.2%, transparent);
        transition:
            box-shadow 140ms var(--ease-fold),
            scale 100ms var(--ease-fold);
    }

    .alcove.washed {
        background:
            radial-gradient(
                88% 95% at var(--wash-x, 22%) 50%,
                color-mix(in oklab, var(--alcove-wash, var(--accent)) 12%, transparent),
                transparent 73%
            ),
            color-mix(in oklab, var(--ink) 4.2%, transparent);
    }

    .alcove.r {
        flex-direction: row-reverse;
        text-align: right;
    }

    .alcove-hit {
        position: absolute;
        inset: 0;
        z-index: 1;
        border-radius: inherit;
        cursor: pointer;
    }

    @media (hover: hover) {
        .alcove.interactive:has(.alcove-hit:hover) {
            box-shadow:
                inset 0 1px 0 color-mix(in oklab, white 18%, transparent),
                inset 0 0 0 1px color-mix(in oklab, white 7%, transparent);
        }
    }

    .alcove.interactive:has(.alcove-hit:active) {
        scale: 0.99;
    }

    @media (prefers-color-scheme: light) {
        .alcove {
            background: color-mix(in oklab, white 48%, transparent);
            box-shadow:
                inset 0 1px 0 color-mix(in oklab, white 90%, transparent),
                inset 0 0 0 1px var(--row-hover);
        }

        .alcove.washed {
            background:
                radial-gradient(
                    88% 95% at var(--wash-x, 22%) 50%,
                    color-mix(in oklab, var(--alcove-wash, var(--accent)) 10%, transparent),
                    transparent 73%
                ),
                color-mix(in oklab, white 48%, transparent);
        }

        @media (hover: hover) {
            .alcove.interactive:has(.alcove-hit:hover) {
                box-shadow:
                    inset 0 1px 0 color-mix(in oklab, white 96%, transparent),
                    inset 0 0 0 1px var(--glass-edge);
            }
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
        gap: 6px;
        min-width: 0;
    }

    .alcove.interactive .dial-slot,
    .alcove.interactive .copy {
        pointer-events: none;
    }

    .alcove.r .copy {
        align-items: flex-end;
    }

    .stale .dial-slot,
    .stale .copy {
        opacity: 0.58;
    }

    @media (prefers-reduced-motion: reduce) {
        .alcove {
            transition-duration: 1ms;
        }
    }

    :global(:root[data-calm="true"]) .alcove {
        transition-duration: 1ms;
    }
</style>
