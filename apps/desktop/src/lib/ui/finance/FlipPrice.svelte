<script lang="ts">
    import { untrack } from "svelte";
    import { diffFlipDigits, type FlipSlot } from "../../modules/finance.ts";

    type Props = {
        value: string;
        numeric?: number;
        size?: number;
        weight?: number;
        animate?: boolean;
    };
    let { value, numeric, size = 18, weight = 500, animate = true }: Props = $props();

    let prevValue = untrack(() => value);
    let prevNumeric = untrack(() => numeric);
    let slots = $state<FlipSlot[]>([...untrack(() => value)].map((char) => ({ char, rolling: false })));
    let rollGen = $state(0);

    function syncDigits() {
        const current = value;
        const curNum = numeric;
        if (!animate || current === prevValue) {
            prevValue = current;
            prevNumeric = curNum;
            slots = [...current].map((char) => ({ char, rolling: false }));
            return;
        }
        const dir: "up" | "down" | "flat" =
            curNum !== undefined && prevNumeric !== undefined
                ? curNum > prevNumeric
                    ? "up"
                    : curNum < prevNumeric
                      ? "down"
                      : "flat"
                : "up";
        const nextSlots = diffFlipDigits(prevValue, current, dir);
        prevValue = current;
        prevNumeric = curNum;
        slots = nextSlots;
        rollGen++;
        const id = window.setTimeout(() => {
            slots = [...current].map((char) => ({ char, rolling: false }));
        }, 440);
        return () => clearTimeout(id);
    }
</script>

<span
    class="flip-price"
    style:font-size="{size}px"
    style:font-weight={weight}
    aria-live="off"
    aria-label={value}
    {@attach syncDigits}
>
    {#each slots as slot, i (`${i}-${slot.rolling ? rollGen : 0}`)}
        {#if slot.rolling && slot.dir}
            <span class={["flip-slot", slot.dir === "up" ? "is-up" : "is-down"]} aria-hidden="true">
                <span class="fp-old">{slot.prev}</span>
                <span class="fp-new">{slot.char}</span>
            </span>
        {:else if slot.char === "$" || slot.char === "€" || slot.char === "£" || slot.char === "¥"}
            <span class="fp-cur" aria-hidden="true">{slot.char}</span>
        {:else if slot.char === "%"}
            <span class="fp-dec" aria-hidden="true">{slot.char}</span>
        {:else}
            <span aria-hidden="true">{slot.char}</span>
        {/if}
    {/each}
</span>

<style>
    .flip-price {
        display: inline-flex;
        align-items: baseline;
        font-family: var(--font-display);
        font-variant-numeric: tabular-nums;
        letter-spacing: -0.02em;
        line-height: 1;
        white-space: nowrap;
        color: var(--ink);
    }

    .fp-cur {
        opacity: 0.62;
        font-weight: 400;
        margin-right: 1px;
        font-size: 0.72em;
    }

    .fp-dec {
        opacity: 0.78;
    }

    .flip-slot {
        position: relative;
        display: inline-flex;
        align-items: center;
        justify-content: center;
        height: 1.16em;
        min-width: 0.62em;
        margin-block: -0.08em;
        padding-inline: 0.04em;
        overflow: hidden;
        vertical-align: -0.06em;
        border-radius: 5px;
        mask-image: linear-gradient(to bottom, transparent 0%, black 18%, black 84%, transparent 100%);
        animation: flash-out 420ms ease-out forwards;
    }

    .flip-slot.is-up {
        background: linear-gradient(
            180deg,
            transparent 8%,
            color-mix(in oklab, var(--fin-up) 15%, transparent) 62%,
            transparent 100%
        );
        box-shadow: inset 0 -1px 0 color-mix(in oklab, var(--fin-up) 28%, transparent);
    }

    .flip-slot.is-down {
        background: linear-gradient(
            180deg,
            transparent 8%,
            color-mix(in oklab, var(--fin-down) 15%, transparent) 62%,
            transparent 100%
        );
        box-shadow: inset 0 -1px 0 color-mix(in oklab, var(--fin-down) 28%, transparent);
    }

    .fp-old {
        position: absolute;
        left: 0;
        right: 0;
        text-align: center;
        color: var(--ink-muted);
        animation: roll-out 340ms var(--ease-unfold) forwards;
    }

    .fp-new {
        position: relative;
        display: inline-block;
        animation: roll-in 340ms var(--ease-unfold) forwards;
    }

    .is-up .fp-new {
        color: var(--fin-up);
    }

    .is-down .fp-new {
        color: var(--fin-down);
    }

    @keyframes roll-out {
        from {
            transform: translateY(0);
            opacity: 0.9;
        }
        to {
            transform: translateY(-100%);
            opacity: 0;
        }
    }

    @keyframes roll-in {
        from {
            transform: translateY(100%);
            opacity: 0.4;
        }
        to {
            transform: translateY(0);
            opacity: 1;
        }
    }

    @keyframes flash-out {
        0% {
            opacity: 1;
        }
        75% {
            opacity: 1;
        }
        100% {
            background: transparent;
            box-shadow: none;
        }
    }

    @media (prefers-reduced-motion: reduce) {
        .flip-slot,
        .fp-old,
        .fp-new {
            animation-duration: 1ms;
        }
    }

    :global(:root[data-calm="true"]) .flip-slot,
    :global(:root[data-calm="true"]) .fp-old,
    :global(:root[data-calm="true"]) .fp-new {
        animation-duration: 1ms;
    }
</style>
