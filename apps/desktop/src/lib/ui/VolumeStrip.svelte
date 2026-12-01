<script lang="ts">
    import { sound } from "../modules/sound.svelte.ts";
    import Icon from "./Icon.svelte";
    import VolumeSlider from "./VolumeSlider.svelte";

    type Props = {
        variant?: "ribbon" | "fluid";
    };
    let { variant = "ribbon" }: Props = $props();
</script>

<div class={["vol-strip", variant]} onwheel={(e) => sound.wheel(e)}>
    <button
        type="button"
        class="mute-btn"
        aria-label={sound.muted ? "Unmute" : "Mute"}
        aria-pressed={sound.muted}
        onclick={() => sound.toggleMute()}
    >
        <Icon name={sound.muted ? "muted" : "speaker"} size={14} />
    </button>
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
        gap: 9px;
        padding: 3px 8px 4px;
    }

    .mute-btn {
        display: inline-grid;
        place-items: center;
        width: 24px;
        height: 24px;
        border-radius: 999px;
        color: var(--ink-soft);
        cursor: pointer;
        flex: none;
        transition:
            color 140ms var(--ease-fold),
            background-color 140ms var(--ease-fold);
    }

    @media (hover: hover) {
        .mute-btn:hover {
            color: var(--ink);
            background: var(--row-hover);
        }
    }

    .vol-pct {
        font: 400 11.5px/1 var(--font-sans);
        color: var(--ink-muted);
        font-variant-numeric: tabular-nums;
        min-width: 28px;
        text-align: right;
        flex: none;
    }

    @media (prefers-reduced-motion: reduce) {
        .mute-btn {
            transition-duration: 1ms;
        }
    }

    :global(:root[data-calm="true"]) .mute-btn {
        transition-duration: 1ms;
    }
</style>
