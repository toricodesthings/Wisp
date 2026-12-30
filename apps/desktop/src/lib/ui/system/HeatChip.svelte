<script lang="ts">
    import TextButton from "../primitives/TextButton.svelte";
    import { band, heatColor, heatWord } from "../../modules/system.ts";
    import Icon from "../Icon.svelte";

    type Props = { temp: number | null; max: number | null; onallow?: () => void };
    let { temp, max, onallow }: Props = $props();
    const label = $derived(temp === null ? "No temperature reading" : `${temp} degrees, ${heatWord(temp, max)}`);
</script>

<span class={["chip", temp === null && "none"]} style:--h={heatColor(temp, max)} data-band={band(temp, max)}>
    <span class="read" role="img" aria-label={label}>
        <Icon name="thermo" size={13} />
        <b>{temp === null ? "—" : `${temp}°`}</b>
    </span>
    {#if temp === null && onallow}
        <TextButton onclick={(e) => (e.stopPropagation(), onallow())}>Allow</TextButton>
    {/if}
</span>

<style>
    .chip {
        --text-button-weight: 600;
        display: inline-flex;
        align-items: center;
        gap: 4px;
        height: 22px;
        padding: 0 8px;
        border-radius: 999px;
        color: var(--h);
        background: color-mix(in oklab, var(--h) 13%, transparent);
        font: 500 var(--t-xs)/1 var(--font-display);
        font-variant-numeric: tabular-nums;
        white-space: nowrap;
    }

    .read {
        display: inline-flex;
        align-items: center;
        gap: 4px;
    }

    .chip b {
        font-weight: 600;
    }

    .chip.none {
        color: var(--ink-muted);
        background: color-mix(in oklab, var(--ink) 6%, transparent);
    }
</style>
