<script lang="ts">
    import type { Snippet } from "svelte";

    type Props = {
        color?: string;
        pct?: string;
        dayPct?: string;
        size?: number;
        children: Snippet;
    };
    let { color, pct = "26%", dayPct = "18%", size, children }: Props = $props();
</script>

<div
    class={["halo", color && "glow"]}
    style:width={size ? `${size}px` : undefined}
    style:height={size ? `${size}px` : undefined}
    style:--halo-col={color}
    style:--halo-pct={pct}
    style:--halo-day={dayPct}
>
    {@render children()}
</div>

<style>
    .halo {
        position: relative;
        flex: none;
        display: grid;
        place-items: center;
    }

    .halo > :global(*) {
        grid-area: 1 / 1;
    }

    .halo.glow::before {
        content: "";
        position: absolute;
        inset: -16px;
        border-radius: 999px;
        pointer-events: none;
        background: radial-gradient(
            circle closest-side,
            color-mix(in oklab, var(--halo-col, var(--accent)) var(--halo-pct, 26%), transparent) 0%,
            color-mix(in oklab, var(--halo-col, var(--accent)) 8%, transparent) 52%,
            transparent 100%
        );
    }

    @media (prefers-color-scheme: light) {
        .halo.glow::before {
            background: radial-gradient(
                circle closest-side,
                color-mix(in oklab, var(--halo-col, var(--accent)) var(--halo-day, 18%), transparent) 0%,
                color-mix(in oklab, var(--halo-col, var(--accent)) 5%, transparent) 55%,
                transparent 100%
            );
        }
    }
</style>
