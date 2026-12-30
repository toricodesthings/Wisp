<script lang="ts">
    import { waveform } from "../modules/waveform.svelte.ts";
    import Icon from "../ui/Icon.svelte";
    import type { Live } from "./peek.ts";
    import Wings from "./Wings.svelte";

    let { live, onwing }: { live: Live; onwing: (width: number) => void } = $props();

    function liveBars(el: HTMLElement) {
        return waveform.subscribe((frame) => {
            for (let i = 0; i < 5; i++) {
                const level = 0.26 + (frame.bands5[i] / 255) * 0.66;
                el.style.setProperty(`--b${i}`, level.toFixed(3));
            }
        });
    }
</script>

<Wings {onwing}>
    {#snippet left()}
        <span class={["lead", live.tone]}>
            {#if live.art}
                <img class="art" src={live.art} alt="" width="28" height="28" decoding="async" />
            {:else}
                <Icon name={live.icon} size={20} />
            {/if}
        </span>
    {/snippet}
    {#snippet right()}
        {#if live.text}
            <span class={["display figure", live.tone]}>{live.text}</span>
        {:else}
            <span class="bars" role="img" aria-label="Music playing" {@attach liveBars}>
                <i></i><i></i><i></i><i></i><i></i>
            </span>
        {/if}
    {/snippet}
</Wings>

<style>
    .lead {
        display: grid;
        place-items: center;
        color: var(--ink-soft);
    }

    .art {
        display: block;
        width: 28px;
        height: 28px;
        border-radius: var(--r-tile);
        corner-shape: superellipse(1.3);
        object-fit: cover;
        box-shadow: 0 0 0 1px var(--glass-edge);
    }

    .accent {
        color: var(--accent);
    }

    .lunar {
        color: var(--lunar);
    }

    .figure {
        color: var(--ink);
    }

    .figure.accent {
        color: var(--accent);
    }

    .figure.lunar {
        color: var(--lunar);
    }

    .bars {
        display: flex;
        color: var(--ink-soft);
        gap: 2.5px;
        align-items: center;
        height: 20px;
    }

    .bars i {
        width: 2.8px;
        height: 100%;
        border-radius: 2px;
        background: currentColor;
        transform-origin: center;
        scale: 1 var(--b0, 0.35);
        transition: scale 40ms ease-out;
    }

    .bars i:nth-child(2) {
        scale: 1 var(--b1, 0.35);
    }

    .bars i:nth-child(3) {
        scale: 1 var(--b2, 0.35);
    }

    .bars i:nth-child(4) {
        scale: 1 var(--b3, 0.35);
    }

    .bars i:nth-child(5) {
        scale: 1 var(--b4, 0.35);
    }

    @media (prefers-reduced-motion: reduce) {
        .bars i {
            scale: 1 0.35;
            transition: none;
        }
    }

    :global(:root[data-calm="true"]) .bars i {
        scale: 1 0.35;
        transition: none;
    }
</style>
