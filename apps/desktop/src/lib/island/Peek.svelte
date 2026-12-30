<script lang="ts">
    import { settings } from "../settings.svelte.ts";
    import { parts } from "../time.ts";
    import Marquee from "../ui/Marquee.svelte";
    import WeatherGlyph from "../ui/WeatherGlyph.svelte";
    import type { PeekRight } from "./peek.ts";
    import Wings from "./Wings.svelte";

    type Props = {
        now: Date;
        fact: PeekRight;
        onwing: (width: number) => void;
    };
    let { now, fact, onwing }: Props = $props();
    const t = $derived(parts(now, undefined, settings.clockFormat));
</script>

<Wings {onwing}>
    {#snippet left()}
        <span class="display ink">{t.main}</span>
    {/snippet}
    {#snippet right()}
        {#if fact.truncate}
            <span class={["track", fact.tone]}><Marquee text={fact.text} /></span>
        {:else}
            <span class={["display", fact.tone]}>
                {#if fact.glyph}<WeatherGlyph name={fact.glyph} size={20} />{/if}
                {fact.text}
            </span>
        {/if}
    {/snippet}
</Wings>

<style>
    .display {
        display: flex;
        align-items: center;
        gap: 4px;
    }

    .track {
        display: block;
        max-width: 80px;
        font-size: var(--t-sm);
        font-weight: 400;
    }

    .accent {
        color: var(--accent);
    }

    .lunar {
        color: var(--lunar);
    }

    .ink {
        color: var(--ink);
    }

    .soft {
        color: var(--ink-soft);
    }
</style>
