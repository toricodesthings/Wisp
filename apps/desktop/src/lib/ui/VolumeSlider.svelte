<script lang="ts">
    import { sound } from "../modules/sound.svelte.ts";
    import type { Layout } from "../settings.ts";

    type Props = {
        layout?: Layout;
        compact?: boolean;
    };

    let { layout, compact = false }: Props = $props();
</script>

<input
    type="range"
    min="0"
    max="100"
    value={sound.percent}
    aria-label="Volume"
    aria-valuetext="{sound.percent}%"
    class={["slider", layout, compact && "compact"]}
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

    .slider.compact {
        width: 84px;
        height: 3.5px;
    }

    .slider::-webkit-slider-thumb {
        appearance: none;
        width: 12px;
        height: 12px;
        border-radius: 999px;
        background: var(--ink);
        box-shadow: 0 1px 4px rgb(0 0 0 / 0.4);
    }

    .slider.compact::-webkit-slider-thumb {
        width: 10px;
        height: 10px;
        box-shadow: 0 1px 4px rgb(0 0 0 / 0.35);
    }
</style>
