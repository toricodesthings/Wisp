<script lang="ts">
    import { waveform } from "../modules/waveform.svelte.ts";
    import Icon from "../ui/Icon.svelte";
    import type { Live } from "./peek.ts";

    let { live }: { live: Live } = $props();

    function liveBars(el: HTMLElement) {
        return waveform.subscribe((frame) => {
            for (let i = 0; i < 5; i++) {
                const level = 0.26 + (frame.bands5[i] / 255) * 0.66;
                el.style.setProperty(`--b${i}`, level.toFixed(3));
            }
        });
    }
</script>

<div class="live">
    <span class={["lead", live.tone]}>
        {#if live.art}
            <img class="art" src={live.art} alt="" width="28" height="28" decoding="async" />
        {:else}
            <Icon name={live.icon} size={20} />
        {/if}
    </span>
    <span class="gap" aria-hidden="true"></span>
    {#if live.text}
        <span class={["tail display figure", live.tone]}>{live.text}</span>
    {:else}
        <span class="tail bars" role="img" aria-label="Music playing" {@attach liveBars}>
            <i></i><i></i><i></i><i></i><i></i>
        </span>
    {/if}
</div>

<style>
    .live {
        position: absolute;
        inset: 0;
        display: grid;
        grid-template-columns: 1fr auto 1fr;
        align-items: center;
        padding: 0 12px;
        pointer-events: none;
        animation: arrive 360ms var(--ease-unfold) both;
    }

    @keyframes arrive {
        from {
            opacity: 0;
            scale: 0.9;
        }
    }

    .gap {
        width: 96px;
    }

    .lead {
        display: grid;
        place-items: center;
        justify-self: start;
        width: 28px;
        height: 28px;
        color: var(--ink-soft);
    }

    .art {
        display: block;
        width: 28px;
        height: 28px;
        border-radius: 9px;
        corner-shape: superellipse(1.3);
        object-fit: cover;
        box-shadow: 0 0 0 1px var(--glass-edge);
    }

    .tail {
        display: flex;
        justify-self: end;
        color: var(--ink-soft);
    }

    .accent {
        color: var(--accent);
    }

    .lunar {
        color: var(--lunar);
    }

    .figure {
        font-size: 18px;
        font-weight: 500;
        white-space: nowrap;
        font-variant-numeric: tabular-nums;
        color: var(--ink);
    }

    .figure.accent {
        color: var(--accent);
    }

    .figure.lunar {
        color: var(--lunar);
    }

    .bars {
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
        .live {
            animation: none;
        }

        .bars i {
            scale: 1 0.35;
            transition: none;
        }
    }

    :global(:root[data-calm="true"]) .live {
        animation: none;
    }

    :global(:root[data-calm="true"]) .bars i {
        scale: 1 0.35;
        transition: none;
    }
</style>
