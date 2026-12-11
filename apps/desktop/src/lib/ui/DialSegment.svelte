<script lang="ts">
    import Icon from "./Icon.svelte";

    type Props = {
        value: string;
        unit?: string;
        label: string;
        active?: boolean;
        tabbable?: boolean;
        keepFocus?: boolean;
        font?: "hero" | "cadence";
        onselect: () => void;
        onstep: (delta: number) => void;
        onwheel: (e: WheelEvent) => void;
    };
    let {
        value,
        unit,
        label,
        active = false,
        tabbable = true,
        keepFocus = false,
        font = "hero",
        onselect,
        onstep,
        onwheel,
    }: Props = $props();
</script>

<span class={["dial-seg", font, active && "active"]} {onwheel}>
    <button
        type="button"
        tabindex={tabbable ? 0 : -1}
        class="dial-hit"
        aria-label="Edit {label}"
        onmousedown={(e) => {
            if (keepFocus) e.preventDefault();
        }}
        onclick={onselect}
    >
        {value}{#if unit}<small>{unit}</small>{/if}
    </button>
    <span class="dial-chevs">
        <button
            type="button"
            tabindex="-1"
            class="dial-chev"
            aria-label="Increase {label}"
            onmousedown={(e) => e.preventDefault()}
            onclick={() => onstep(1)}
        >
            <Icon name="up" size={12} />
        </button>
        <button
            type="button"
            tabindex="-1"
            class="dial-chev"
            aria-label="Decrease {label}"
            onmousedown={(e) => e.preventDefault()}
            onclick={() => onstep(-1)}
        >
            <Icon name="down" size={12} />
        </button>
    </span>
</span>

<style>
    .dial-seg {
        position: relative;
        display: inline-flex;
        align-items: center;
        justify-content: center;
        min-width: 74px;
        padding: 4px 28px 4px 8px;
        border-radius: 14px;
        corner-shape: superellipse(1.3);
        background: color-mix(in oklab, var(--ink) 5%, transparent);
        color: var(--ink);
        transition:
            background-color 140ms var(--ease-fold),
            color 140ms var(--ease-fold);
    }

    .dial-seg.cadence {
        min-width: 96px;
        padding: 4px 28px 4px 12px;
        font: 450 var(--t-xl)/1 var(--font-display);
        font-variant-numeric: tabular-nums;
    }

    .dial-seg.cadence small {
        margin-left: 2px;
        font-size: var(--t-sm);
        font-weight: 400;
        color: var(--ink-muted);
    }

    :global(.editing) > .dial-seg:not(.active) {
        background: transparent;
    }

    .dial-seg.active {
        background: var(--accent-soft);
        color: var(--accent);
    }

    .dial-seg.active::after {
        content: "";
        position: absolute;
        left: 16px;
        right: 26px;
        bottom: 1px;
        height: 2px;
        border-radius: 999px;
        background: var(--accent);
    }

    .dial-hit {
        font: inherit;
        color: inherit;
        cursor: pointer;
        line-height: 1;
    }

    .dial-chevs {
        position: absolute;
        inset-block: 6px;
        inset-inline-end: 4px;
        display: flex;
        flex-direction: column;
        justify-content: space-between;
    }

    .dial-chev {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        width: 22px;
        flex: 1;
        min-height: 0;
        color: var(--ink-muted);
        opacity: 0;
        cursor: pointer;
        transition:
            opacity 140ms var(--ease-fold),
            color 140ms var(--ease-fold);
    }

    @media (hover: hover) {
        .dial-seg:hover {
            background: color-mix(in oklab, var(--ink) 8%, transparent);
        }

        .dial-seg:hover .dial-chev {
            opacity: 0.65;
        }
    }

    .dial-seg.active .dial-chev {
        color: var(--accent);
        opacity: 0.72;
    }

    @media (hover: hover) {
        .dial-seg.active:hover {
            background: var(--accent-soft);
        }

        .dial-chev:hover {
            color: var(--ink);
            opacity: 1;
        }

        .dial-seg.active .dial-chev:hover {
            color: var(--accent);
            opacity: 1;
        }
    }

    @media (prefers-reduced-motion: reduce) {
        .dial-seg,
        .dial-chev {
            transition-duration: 1ms;
        }
    }

    :global(:root[data-calm="true"]) .dial-seg,
    :global(:root[data-calm="true"]) .dial-chev {
        transition-duration: 1ms;
    }
</style>
