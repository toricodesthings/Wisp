<script lang="ts">
    import { planes } from "../modules/atmos.ts";
    import type { Sky } from "../modules/weather.ts";

    type Props = {
        sky: NonNullable<Sky>;
        lean: number;
        still: boolean;
        variant?: "shelf" | "alcove";
        side?: "l" | "r";
    };
    let { sky, lean, still, variant = "shelf", side = "r" }: Props = $props();

    const layers = $derived(planes(sky.kind, sky.strength));
    const fog = $derived(sky.kind === "fog");
</script>

<div class={["atmos", sky.kind, still && "still", variant === "alcove" && ["alcove", side]]} aria-hidden="true">
    <div class="tilt" style:rotate="{fog ? 0 : lean}deg">
        {#each layers as plane, i (i)}
            <i
                style:--d="{plane.seconds}s"
                style:--sway="{plane.sway}px"
                style:mask-image={plane.tile}
                style:mask-size={fog ? `${plane.width}px 100%` : `${plane.width}px 220px`}
                style:mask-repeat={fog ? "repeat-x" : "repeat"}
            ></i>
        {/each}
    </div>
</div>

<style>
    .atmos {
        position: absolute;
        inset: 0;
        z-index: -1;
        overflow: hidden;
        border-radius: inherit;
        pointer-events: none;
        mask-image: linear-gradient(to bottom, transparent 70px, black 190px);
    }

    .alcove {
        z-index: 0;
        mask-image: linear-gradient(to left, black 35%, transparent 98%);
    }

    .alcove.l {
        mask-image: linear-gradient(to right, black 35%, transparent 98%);
    }

    .tilt {
        position: absolute;
        opacity: var(--o);
        inset: -14% -12%;
    }

    i {
        position: absolute;
        inset: -220px 0 0;
        background: var(--atmos-ink);
        animation:
            fall var(--d) linear infinite,
            sway calc(var(--d) * 0.6) ease-in-out infinite alternate;
    }

    i:nth-child(2) {
        opacity: 0.6;
    }

    i:nth-child(3) {
        opacity: 0.4;
    }

    @keyframes fall {
        to {
            translate: 0 220px;
        }
    }

    @keyframes sway {
        from {
            transform: translateX(calc(var(--sway) * -1));
        }
        to {
            transform: translateX(var(--sway));
        }
    }

    .rain {
        --atmos-ink: var(--atmos-rain);
        --o: 0.22;
    }

    .snow {
        --atmos-ink: var(--atmos-snow);
        --o: 0.45;
    }

    .freezing {
        --atmos-ink: var(--atmos-ice);
        --o: 0.28;
    }

    .freezing::after {
        content: "";
        position: absolute;
        inset: auto 0 0;
        height: 36px;
        background: linear-gradient(to top, color-mix(in oklab, var(--atmos-ice) 12%, transparent), transparent);
    }

    .fog {
        --atmos-ink: var(--atmos-fog);
        --o: 0.2;
    }

    .fog i {
        inset: 0 0 0 -440px;
        animation: drift var(--d) linear infinite;
    }

    @keyframes drift {
        to {
            translate: 440px 0;
        }
    }

    @media (prefers-color-scheme: light) {
        .rain {
            --o: 0.2;
        }

        .snow {
            --o: 0.5;
        }

        .fog {
            --o: 0.26;
        }
    }

    .still {
        opacity: 0.5;
    }

    .still i {
        animation-play-state: paused;
    }

    @media (prefers-reduced-motion: reduce) {
        i {
            animation-play-state: paused;
        }
    }

    :global(:root[data-calm="true"]) i {
        animation-play-state: paused;
    }
</style>
