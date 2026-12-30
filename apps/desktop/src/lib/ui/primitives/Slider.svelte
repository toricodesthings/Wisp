<script lang="ts">
    type Props = {
        value: number;
        min: number;
        max: number;
        step: number;
        label: string;
        /** Fixed width in px; without it the slider fills its row. */
        width?: number;
        onchange: (value: number) => void;
    };
    let { value, min, max, step, label, width, onchange }: Props = $props();
    const pct = $derived(((value - min) / (max - min)) * 100);
</script>

<input
    type="range"
    class={["slider", width !== undefined && "sized"]}
    style:width={width === undefined ? undefined : `${width}px`}
    {min}
    {max}
    {step}
    {value}
    aria-label={label}
    aria-valuetext="{Math.round(pct)}%"
    style:--pct="{pct}%"
    oninput={(e) => onchange(e.currentTarget.valueAsNumber)}
/>

<style>
    .slider {
        --thumb: 12px;
        flex: 1 1 0;
        min-width: 0;
        width: 100%;
        height: 24px;
        margin: 0;
        appearance: none;
        cursor: pointer;
        border-radius: 999px;
        background: linear-gradient(to right, var(--ink-soft) var(--pct), var(--track) var(--pct)) center / 100% 4px
            no-repeat;
    }

    .slider.sized {
        flex: none;
    }

    .slider::-webkit-slider-thumb {
        appearance: none;
        width: var(--thumb);
        height: var(--thumb);
        border-radius: 50%;
        background: var(--ink);
        box-shadow: 0 1px 4px color-mix(in oklab, black 40%, transparent);
        transition: scale 140ms var(--ease-fold);
    }

    @media (hover: hover) {
        .slider:hover::-webkit-slider-thumb {
            scale: 1.15;
        }
    }

    .slider:active::-webkit-slider-thumb {
        scale: 1.25;
    }

    @media (prefers-reduced-motion: reduce) {
        .slider::-webkit-slider-thumb {
            transition: var(--still);
        }
    }

    :global(:root[data-calm="true"]) .slider::-webkit-slider-thumb {
        transition: var(--still);
    }
</style>
