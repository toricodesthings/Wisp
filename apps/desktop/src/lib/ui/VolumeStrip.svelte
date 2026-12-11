<script lang="ts">
    import { sound } from "../modules/sound.svelte.ts";
    import Icon from "./Icon.svelte";
    import Button from "./primitives/Button.svelte";
    import VolumeSlider from "./VolumeSlider.svelte";

    type Props = {
        variant?: "ribbon" | "fluid";
    };
    let { variant = "ribbon" }: Props = $props();
</script>

<div class={["vol-strip", variant]} onwheel={(e) => sound.wheel(e)}>
    <Button
        variant="ghost"
        size={24}
        aria-label={sound.muted ? "Unmute" : "Mute"}
        aria-pressed={sound.muted}
        onclick={() => sound.toggleMute()}
    >
        <Icon name={sound.muted ? "muted" : "speaker"} size={14} />
    </Button>
    <VolumeSlider {variant} />
    <span class="vol-pct">{sound.percent}%</span>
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
        font: 400 var(--t-xs)/1 var(--font-sans);
        color: var(--ink-muted);
        font-variant-numeric: tabular-nums;
        min-width: 28px;
        text-align: right;
        flex: none;
    }
</style>
