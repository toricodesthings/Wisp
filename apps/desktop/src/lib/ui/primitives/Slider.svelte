<script lang="ts">
    type Props = {
        value: number;
        min: number;
        max: number;
        step: number;
        label: string;
        onchange: (value: number) => void;
    };
    let { value, min, max, step, label, onchange }: Props = $props();
    const pct = $derived(((value - min) / (max - min)) * 100);
</script>

<input
    type="range"
    class="slider"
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
        flex: none;
        width: 100%;
        height: 4px;
        margin-block: 8px;
        appearance: none;
        cursor: pointer;
        border-radius: 999px;
        background: linear-gradient(to right, var(--ink-soft) var(--pct), var(--track) var(--pct));
    }

    .slider::-webkit-slider-thumb {
        appearance: none;
        width: 14px;
        height: 14px;
        border-radius: 50%;
        background: var(--ink);
        box-shadow: 0 0 0 3px var(--item);
    }

    .slider::-moz-range-thumb {
        width: 14px;
        height: 14px;
        border: 0;
        border-radius: 50%;
        background: var(--ink);
        box-shadow: 0 0 0 3px var(--item);
    }
</style>
