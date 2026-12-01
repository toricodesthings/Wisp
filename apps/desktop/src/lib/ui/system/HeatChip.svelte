<script lang="ts">
    import { band, heatColor, heatWord } from "../../modules/system.ts";
    import Icon from "../Icon.svelte";

    type Props = { temp: number | null; max: number | null; onallow?: () => void };
    let { temp, max, onallow }: Props = $props();
    const label = $derived(temp === null ? "No temperature reading" : `${temp} degrees, ${heatWord(temp, max)}`);
</script>

<span
    class={["chip", temp === null && "none"]}
    style:--h={heatColor(temp, max)}
    role="img"
    aria-label={label}
    data-band={band(temp, max)}
>
    <Icon name="thermo" size={13} />
    <b>{temp === null ? "—" : `${temp}°`}</b>
    {#if temp === null && onallow}
        <button type="button" class="allow" onclick={(e) => (e.stopPropagation(), onallow())}>Allow</button>
    {/if}
</span>

<style>
    .chip {
        display: inline-flex;
        align-items: center;
        gap: 4px;
        height: 22px;
        padding: 0 9px 0 7px;
        border-radius: 999px;
        color: var(--h);
        background: color-mix(in oklab, var(--h) 13%, transparent);
        font: 500 12px/1 var(--font-display);
        font-variant-numeric: tabular-nums;
        white-space: nowrap;
    }

    .chip b {
        font-weight: 600;
    }

    .chip.none {
        color: var(--ink-muted);
        background: color-mix(in oklab, var(--ink) 6%, transparent);
    }

    .allow {
        color: var(--accent);
        font-weight: 600;
        cursor: pointer;
    }
</style>
