<script lang="ts">
    import { sound } from "../../modules/sound.svelte.ts";
    import type { Layout } from "../../settings.ts";

    type Props = {
        layout?: Layout;
        compact?: boolean;
        variant?: "default" | "ribbon" | "fluid";
    };

    let { layout, compact = false, variant = "default" }: Props = $props();
</script>

<input
    type="range"
    min="0"
    max="100"
    value={sound.percent}
    aria-label="Volume"
    aria-valuetext="{sound.percent}%"
    class={["slider", layout, compact && "compact", variant !== "default" && variant]}
    style:--pct="{sound.percent}%"
    oninput={(e) => sound.setVolume(Number(e.currentTarget.value) / 100)}
/>

<style>
    .slider {
        width: 100%;
        appearance: none;
        height: 3px;
        border-radius: 999px;
        background: linear-gradient(
            to right,
            var(--ink-soft) 0%,
            var(--ink-soft) var(--pct),
            var(--track) var(--pct),
            var(--track) 100%
        );
        cursor: pointer;
    }

    .slider.horizon {
        width: 120px;
    }

    .slider.ribbon {
        width: 94px;
        height: 3.5px;
    }

    .slider.fluid {
        flex: 1;
        min-width: 0;
        width: auto;
        height: 3.5px;
    }

    .slider.compact {
        width: 104px;
        height: 24px;
        background-size: 100% 5px;
        background-position: center;
        background-repeat: no-repeat;
        background-image: linear-gradient(
            to right,
            var(--ink) 0%,
            var(--ink) var(--pct),
            var(--track) var(--pct),
            var(--track) 100%
        );
    }

    .slider::-webkit-slider-thumb {
        appearance: none;
        width: 12px;
        height: 12px;
        border-radius: 999px;
        background: var(--ink);
        box-shadow: 0 1px 4px color-mix(in oklab, black 40%, transparent);
    }

    .slider.ribbon::-webkit-slider-thumb,
    .slider.fluid::-webkit-slider-thumb {
        width: 10px;
        height: 10px;
        box-shadow: 0 1px 4px color-mix(in oklab, black 35%, transparent);
    }

    .slider.compact::-webkit-slider-thumb {
        width: 14px;
        height: 14px;
        box-shadow: 0 1px 4px color-mix(in oklab, black 42%, transparent);
    }

    .slider::-moz-range-thumb {
        width: 12px;
        height: 12px;
        border: 0;
        border-radius: 999px;
        background: var(--ink);
        box-shadow: 0 1px 4px color-mix(in oklab, black 40%, transparent);
    }

    .slider.ribbon::-moz-range-thumb,
    .slider.fluid::-moz-range-thumb {
        width: 10px;
        height: 10px;
    }
</style>
