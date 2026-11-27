<script lang="ts">
    import Icon from "../ui/Icon.svelte";
    import type { Live } from "./peek.ts";

    let { live }: { live: Live } = $props();
</script>

<div class="live">
    <span class={["side", live.tone]}><Icon name={live.icon} size={16} /></span>
    <span class="gap" aria-hidden="true"></span>
    {#if live.text}
        <span class={["side end display figure", live.tone]}>{live.text}</span>
    {:else}
        <span class="side end bars" role="img" aria-label="Music playing">
            <i></i><i></i><i></i><i></i>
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
        padding: 0 18px;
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

    .side {
        display: flex;
        color: var(--ink-soft);
    }

    .end {
        justify-self: end;
    }

    .accent {
        color: var(--accent);
    }

    .figure {
        font-size: 15px;
        font-weight: 500;
        white-space: nowrap;
        font-variant-numeric: tabular-nums;
        color: var(--ink);
    }

    .figure.accent {
        color: var(--accent);
    }

    /* shortcut: placeholder bars, not driven by audio; swap for real levels when media exposes them. */
    .bars {
        gap: 2.5px;
        align-items: center;
        height: 16px;
    }

    .bars i {
        width: 2.5px;
        height: 100%;
        border-radius: 2px;
        background: currentColor;
        transform-origin: center;
        scale: 1 0.35;
        animation: level 1.1s ease-in-out infinite alternate;
    }

    .bars i:nth-child(2) {
        animation-delay: -0.35s;
        animation-duration: 0.9s;
    }

    .bars i:nth-child(3) {
        animation-delay: -0.7s;
        animation-duration: 1.3s;
    }

    .bars i:nth-child(4) {
        animation-delay: -0.2s;
    }

    @keyframes level {
        to {
            scale: 1 0.9;
        }
    }

    @media (prefers-reduced-motion: reduce) {
        .live,
        .bars i {
            animation: none;
        }
    }

    :global(:root[data-calm="true"]) .live,
    :global(:root[data-calm="true"]) .bars i {
        animation: none;
    }
</style>
