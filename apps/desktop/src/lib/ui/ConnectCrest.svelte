<script lang="ts">
    import type { Snippet } from "svelte";
    import { MediaQuery } from "svelte/reactivity";
    import GlowFilters from "./GlowFilters.svelte";
    import Icon from "./Icon.svelte";

    type Props = {
        tone: "ready" | "waiting" | "connected" | "muted";
        badge?: boolean;
        children: Snippet;
    };
    let { tone, badge = false, children }: Props = $props();

    const light = new MediaQuery("(prefers-color-scheme: light)");
    const uid = $props.id();
    const left = $derived(tone === "muted" ? "var(--lunar)" : "var(--accent)");
    const right = $derived(tone === "connected" ? "var(--accent)" : "var(--lunar)");
    const hi = $derived(light.current ? 0.42 : 0.56);
    const mid = $derived(light.current ? 0.24 : 0.34);
    const fill = $derived(light.current ? 0.08 : 0.13);
    const dash = $derived(tone === "waiting" ? "3 5" : undefined);
</script>

<div class="crest" aria-hidden="true">
    <svg viewBox="0 0 632 74">
        <defs>
            <GlowFilters {uid} />
            <linearGradient id="{uid}-l" x1="0" x2="1">
                <stop offset="0" stop-color={left} stop-opacity="0" />
                <stop offset=".45" stop-color={left} stop-opacity={mid} />
                <stop offset="1" stop-color={left} stop-opacity={hi} />
            </linearGradient>
            <linearGradient id="{uid}-r" x1="0" x2="1">
                <stop offset="0" stop-color={right} stop-opacity={hi} />
                <stop offset=".55" stop-color={right} stop-opacity={mid} />
                <stop offset="1" stop-color={right} stop-opacity="0" />
            </linearGradient>
            <linearGradient id="{uid}-fl" x1="0" x2="1">
                <stop offset="0" stop-color={left} stop-opacity="0" />
                <stop offset="1" stop-color={left} stop-opacity={fill} />
            </linearGradient>
            <linearGradient id="{uid}-fr" x1="0" x2="1">
                <stop offset="0" stop-color={right} stop-opacity={fill} />
                <stop offset="1" stop-color={right} stop-opacity="0" />
            </linearGradient>
            <mask id="{uid}-m">
                <rect width="632" height="74" fill="white" />
                <circle cx="316" cy="37" r="33" fill="black" />
            </mask>
        </defs>
        <g mask="url(#{uid}-m)" fill="none" stroke-linecap="round">
            <path d="M16,37 C110,37 188,16 284,22 L284,52 C188,58 110,37 16,37 Z" fill="url(#{uid}-fl)" />
            <path d="M616,37 C522,37 444,16 348,22 L348,52 C444,58 522,37 616,37 Z" fill="url(#{uid}-fr)" />
            <path d="M16,37 C118,37 192,16 284,22" stroke="url(#{uid}-l)" stroke-width="1.35" />
            <path d="M16,37 C118,37 192,58 284,52" stroke="url(#{uid}-l)" stroke-opacity=".62" stroke-width="1.1" />
            <path d="M616,37 C514,37 440,16 348,22" stroke="url(#{uid}-r)" stroke-width="1.35" />
            <path d="M616,37 C514,37 440,58 348,52" stroke="url(#{uid}-r)" stroke-opacity=".62" stroke-width="1.1" />
            <line
                x1="78"
                y1="37"
                x2="282"
                y2="37"
                stroke="url(#{uid}-l)"
                stroke-opacity=".38"
                stroke-dasharray={dash}
            />
            <line
                x1="350"
                y1="37"
                x2="554"
                y2="37"
                stroke="url(#{uid}-r)"
                stroke-opacity=".38"
                stroke-dasharray={dash}
            />
        </g>
        <g fill="none" stroke-width="1.3" stroke-linecap="round">
            <path d="M286,21 A35,35 0 0 0 286,53" stroke={left} stroke-opacity={hi} />
            <path d="M346,21 A35,35 0 0 1 346,53" stroke={right} stroke-opacity={hi} />
        </g>
        <circle cx="198" cy="27" r="1.4" fill={left} opacity=".72" />
        <circle cx="434" cy="27" r="1.4" fill={right} opacity=".72" />
        <circle cx="256" cy="48" r="1.1" fill={left} opacity=".48" />
        <circle cx="376" cy="48" r="1.1" fill={right} opacity=".48" />
        {#if tone === "waiting"}
            <g class="pulse">
                <circle cx="244" cy="37" r="2.4" fill="var(--accent)" filter="url(#{uid}-bloom)" />
                <circle cx="388" cy="37" r="2.4" fill="var(--lunar)" filter="url(#{uid}-bloom)" />
            </g>
        {/if}
    </svg>
    <div class={["medallion", tone]}>
        {@render children()}
        {#if badge}
            <span class="badge"><Icon name="check" size={12} /></span>
        {/if}
    </div>
</div>

<style>
    .crest {
        position: relative;
        width: 632px;
        height: 74px;
        flex: none;
        display: grid;
        place-items: center;
    }

    svg {
        position: absolute;
        inset: 0;
        width: 100%;
        height: 100%;
        overflow: visible;
        pointer-events: none;
    }

    .medallion {
        position: relative;
        width: 48px;
        height: 48px;
        border-radius: 999px;
        display: grid;
        place-items: center;
        color: var(--accent);
        background: radial-gradient(
            circle at 50% 30%,
            color-mix(in oklab, var(--accent) 26%, transparent),
            color-mix(in oklab, var(--surface-menu) 88%, var(--ink) 6%) 74%
        );
        box-shadow:
            inset 0 1px 0 color-mix(in oklab, white 22%, transparent),
            inset 0 0 0 1px color-mix(in oklab, var(--accent) 28%, var(--glass-edge)),
            0 0 32px -4px color-mix(in oklab, var(--accent) 44%, transparent);
    }

    .medallion::before {
        content: "";
        position: absolute;
        inset: -8px;
        border-radius: 999px;
        border: 1px solid color-mix(in oklab, var(--accent) 20%, transparent);
    }

    .medallion.waiting::after {
        content: "";
        position: absolute;
        inset: -15px;
        border-radius: 999px;
        border: 1px dashed color-mix(in oklab, var(--accent) 36%, transparent);
    }

    .medallion.muted {
        color: var(--ink-soft);
        background: radial-gradient(
            circle at 50% 30%,
            color-mix(in oklab, var(--lunar) 22%, transparent),
            color-mix(in oklab, var(--surface-menu) 88%, var(--ink) 6%) 74%
        );
        box-shadow:
            inset 0 1px 0 color-mix(in oklab, white 18%, transparent),
            inset 0 0 0 1px color-mix(in oklab, var(--lunar) 28%, var(--glass-edge)),
            0 0 28px -6px color-mix(in oklab, var(--lunar) 34%, transparent);
    }

    .medallion.muted::before {
        border-color: color-mix(in oklab, var(--lunar) 22%, transparent);
    }

    .medallion.connected {
        padding: 2px;
    }

    .medallion :global(img) {
        width: 100%;
        height: 100%;
        border-radius: 999px;
        object-fit: cover;
        box-shadow: inset 0 0 0 1px color-mix(in oklab, white 22%, transparent);
    }

    .badge {
        position: absolute;
        right: -3px;
        bottom: -2px;
        width: 19px;
        height: 19px;
        border-radius: 999px;
        display: grid;
        place-items: center;
        background: var(--accent);
        color: var(--accent-ink);
        box-shadow: 0 2px 8px color-mix(in oklab, black 45%, transparent);
    }

    .pulse {
        animation: pulse 1.8s ease-in-out infinite;
    }

    @keyframes pulse {
        50% {
            opacity: 0.35;
        }
    }

    @media (prefers-color-scheme: light) {
        .medallion,
        .medallion.muted {
            background: radial-gradient(
                circle at 50% 30%,
                color-mix(in oklab, var(--accent) 16%, transparent),
                color-mix(in oklab, white 82%, transparent) 74%
            );
            box-shadow:
                inset 0 1px 0 white,
                inset 0 0 0 1px color-mix(in oklab, var(--accent) 24%, var(--glass-edge)),
                0 10px 24px -8px color-mix(in oklab, var(--accent) 24%, transparent);
        }
    }

    @media (prefers-reduced-motion: reduce) {
        .pulse {
            animation: none;
        }
    }

    :global(:root[data-calm="true"]) .pulse {
        animation: none;
    }
</style>
