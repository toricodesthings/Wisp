<script lang="ts">
    import Pressable from "./primitives/Pressable.svelte";
    import { sound } from "../modules/sound.svelte.ts";
    import { spotify } from "../modules/spotify.svelte.ts";
    import type { Layout } from "../settings.ts";
    import BottomBar from "./BottomBar.svelte";
    import MuteButton from "./MuteButton.svelte";
    import OutputPicker from "./OutputPicker.svelte";
    import OutputTrigger from "./OutputTrigger.svelte";
    import SlumberHorizon from "./SlumberHorizon.svelte";
    import VolumeSlider from "./primitives/VolumeSlider.svelte";
    import VolumeStrip from "./VolumeStrip.svelte";

    type Props = {
        layout: Layout;
        onopenmusic?: () => void;
    };
    let { layout, onopenmusic }: Props = $props();

    let menuOpen = $state(false);
    let deviceBtn = $state<HTMLElement | null>(null);
    const resume = $derived(spotify.quickResume.slice(0, 2));

    function loadShelf() {
        spotify.ensureStatus();
        if (layout !== "horizon" || !spotify.connected) return;
        const id = window.setTimeout(() => void spotify.loadShelf(), 600);
        return () => clearTimeout(id);
    }
</script>

{#snippet devicePopover()}
    <OutputPicker open={menuOpen} align="start" trigger={deviceBtn} onclose={() => (menuOpen = false)} />
{/snippet}

{#if layout === "horizon"}
    <BottomBar layout="horizon" cols="idle" popover={devicePopover} onopen={onopenmusic}>
        {#snippet left()}
            <OutputTrigger bind:open={menuOpen} bind:el={deviceBtn} />
        {/snippet}

        {#snippet center()}
            {#if resume.length > 0}
                <div class="resume" {@attach loadShelf}>
                    {#each resume as card (card.uri)}
                        <Pressable class="resume-pill" onclick={() => void spotify.play(card.uri)}>
                            {#if card.imageUrl}<img src={card.imageUrl} alt="" width="24" height="24" />{/if}
                            <span class="truncate">{card.name}</span>
                        </Pressable>
                    {/each}
                </div>
            {:else}
                <div class="slumber" {@attach loadShelf}>
                    <SlumberHorizon variant="ribbon" />
                </div>
            {/if}
        {/snippet}

        {#snippet right()}
            <VolumeStrip variant="ribbon" />
        {/snippet}
    </BottomBar>
{:else}
    <BottomBar {layout} onopen={onopenmusic}>
        {#snippet left()}
            <OutputTrigger bind:open={menuOpen} />
            <OutputPicker open={menuOpen} align="center" onclose={() => (menuOpen = false)} />
        {/snippet}

        {#snippet right()}
            <MuteButton size={36} icon={16} />
            <VolumeSlider />
            <span class="pct">{sound.percent}%</span>
        {/snippet}
    </BottomBar>
{/if}

<style>
    .resume {
        display: flex;
        justify-content: center;
        gap: 8px;
        min-width: 0;
    }

    :global(.pressable.resume-pill) {
        display: inline-flex;
        align-items: center;
        gap: 8px;
        min-width: 0;
        max-width: 190px;
        height: 36px;
        padding: 0 12px 0 6px;
        border-radius: var(--r-row);
        corner-shape: superellipse(1.3);
        font: 500 var(--t-xs)/1 var(--font-sans);
        color: var(--ink);
        cursor: pointer;
        background: color-mix(in oklab, var(--ink) 5%, transparent);
        box-shadow: inset 0 1px 0 color-mix(in oklab, white 9%, transparent);
        transition: background-color 140ms var(--ease-fold);
    }

    :global(.resume-pill) img {
        flex: none;
        width: 24px;
        height: 24px;
        border-radius: calc(var(--r-row) - 6px);
        object-fit: cover;
    }

    @media (hover: hover) {
        :global(.pressable.resume-pill:hover) {
            background: color-mix(in oklab, var(--ink) 8%, transparent);
        }
    }

    @media (prefers-reduced-motion: reduce) {
        :global(.pressable.resume-pill) {
            transition: var(--still);
        }
    }

    :global(:root[data-calm="true"]) :global(.pressable.resume-pill) {
        transition: var(--still);
    }

    .pct {
        text-align: right;
    }
</style>
