<script lang="ts">
    import { sound } from "../modules/sound.svelte.ts";
    import MuteButton from "./MuteButton.svelte";
    import VolumeSlider from "./primitives/VolumeSlider.svelte";

    type Props = {
        variant?: "ribbon" | "fluid";
    };
    let { variant = "ribbon" }: Props = $props();
</script>

<div class={["vol-strip", variant]} onwheel={(e) => sound.wheel(e)}>
    <MuteButton size={24} icon={14} />
    <VolumeSlider width={variant === "ribbon" ? 94 : undefined} />
    <span class="vol-pct caption">{sound.percent}%</span>
</div>

<style>
    .vol-strip {
        display: inline-flex;
        align-items: center;
        gap: 8px;
        color: var(--ink-soft);
    }

    .vol-strip.fluid {
        display: flex;
        width: 100%;
        gap: 8px;
        padding: 4px 8px;
    }

    .vol-pct {
        font-variant-numeric: tabular-nums;
        min-width: 28px;
        text-align: right;
        flex: none;
    }
</style>
