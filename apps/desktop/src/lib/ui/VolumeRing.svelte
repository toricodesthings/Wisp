<script lang="ts">
    import Pressable from "./primitives/Pressable.svelte";
    import { arcPath, polar } from "../modules/home.ts";
    import { sound } from "../modules/sound.svelte.ts";
    import Icon from "./Icon.svelte";

    type Props = {
        open?: boolean;
        button?: HTMLButtonElement | null;
        ontoggle: () => void;
    };
    let { open = false, button = $bindable<HTMLButtonElement | null>(null), ontoggle }: Props = $props();

    const CX = 17;
    const CY = 17;
    const R = 13.5;
    const A0 = -135;
    const A1 = 135;
    const trackArc = arcPath(CX, CY, R, A0, A1);

    const silent = $derived(sound.muted || sound.percent === 0);
    const pct = $derived(Math.max(4, Math.min(100, sound.percent)));
    const aVal = $derived(A0 + (pct / 100) * (A1 - A0));
    const valueArc = $derived(silent ? "" : arcPath(CX, CY, R, A0, aVal));
    const tip = $derived(polar(CX, CY, R, aVal));
    const col = $derived(open ? "var(--accent)" : "var(--ink-soft)");
</script>

<Pressable
    bind:element={button}
    class={["vol-ring", open && "open"]}
    aria-label={silent ? "Volume muted" : `Volume ${sound.percent}%`}
    aria-haspopup="menu"
    aria-expanded={open}
    onclick={ontoggle}
    onwheel={(e) => sound.wheel(e)}
>
    <svg class="vr-arc" viewBox="0 0 34 34" aria-hidden="true">
        <path d={trackArc} fill="none" stroke="var(--track)" stroke-width="2" stroke-linecap="round" />
        {#if valueArc}
            <path
                d={valueArc}
                fill="none"
                stroke={col}
                stroke-opacity={open ? 1 : 0.78}
                stroke-width="2.1"
                stroke-linecap="round"
            />
            {#if open}
                <circle cx={tip[0]} cy={tip[1]} r="2.1" fill="var(--accent)" />
            {/if}
        {/if}
    </svg>
    <span class="vr-ic" aria-hidden="true">
        <Icon name={silent ? "muted" : "speaker"} size={13.5} />
    </span>
</Pressable>

<style>
    :global(.pressable.vol-ring) {
        position: relative;
        width: 34px;
        height: 34px;
        flex: none;
        border-radius: 999px;
        display: grid;
        place-items: center;
        color: var(--ink-soft);
        cursor: pointer;
        transition:
            color 140ms var(--ease-fold),
            background-color 140ms var(--ease-fold);
    }

    :global(.pressable.vol-ring.open) {
        color: var(--accent);
        background: color-mix(in oklab, var(--accent) 11%, transparent);
    }

    @media (hover: hover) {
        :global(.pressable.vol-ring:not(.open):hover) {
            color: var(--ink);
            background: var(--row-hover);
        }
    }

    .vr-arc {
        position: absolute;
        inset: 0;
        width: 34px;
        height: 34px;
        overflow: visible;
        pointer-events: none;
    }

    .vr-ic {
        position: relative;
        z-index: 1;
        display: inline-grid;
        place-items: center;
    }

    @media (prefers-reduced-motion: reduce) {
        :global(.pressable.vol-ring) {
            transition: var(--still);
        }
    }

    :global(:root[data-calm="true"]) :global(.pressable.vol-ring) {
        transition: var(--still);
    }
</style>
