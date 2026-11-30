<script lang="ts">
    import { sound } from "../modules/sound.svelte.ts";
    import { spotify } from "../modules/spotify.svelte.ts";
    import type { Layout } from "../settings.ts";
    import BottomBar from "./BottomBar.svelte";
    import Icon from "./Icon.svelte";
    import Menu from "./Menu.svelte";
    import Button from "./primitives/Button.svelte";
    import SlumberHorizon from "./SlumberHorizon.svelte";
    import VolumeSlider from "./VolumeSlider.svelte";
    import VolumeStrip from "./VolumeStrip.svelte";

    type Props = {
        layout: Layout;
        onopenmusic?: () => void;
    };
    let { layout, onopenmusic }: Props = $props();

    let menuOpen = $state(false);
    let deviceBtn = $state<HTMLButtonElement | null>(null);
    const active = $derived(sound.activeDevice);
    const resume = $derived(spotify.quickResume.slice(0, 2));

    function loadShelf() {
        if (layout === "horizon" && spotify.connected) void spotify.loadShelf();
    }
</script>

{#snippet devicePopover()}
    {#if menuOpen && sound.menuItems.length > 0}
        <Menu
            items={sound.menuItems}
            current={sound.current}
            align="start"
            trigger={deviceBtn}
            readonly={sound.switchFailed}
            note={sound.switchFailed ? "Change it in Windows sound settings" : ""}
            onpick={(id) => void sound.pickOutput(id)}
            onclose={() => (menuOpen = false)}
        />
    {/if}
{/snippet}

{#if layout === "horizon"}
    <BottomBar layout="horizon" cols="idle" popover={devicePopover}>
        {#snippet left()}
            <button
                bind:this={deviceBtn}
                type="button"
                class={["idle-dev", menuOpen && "open"]}
                aria-haspopup="menu"
                aria-expanded={menuOpen}
                disabled={sound.devices.length === 0}
                onclick={() => (menuOpen = !menuOpen)}
            >
                <span class="id-orb" aria-hidden="true">
                    <Icon name={active?.kind ?? "speaker"} size={15} />
                </span>
                <span class="id-txt">
                    <span class="id-name truncate">{active?.name ?? "System output"}</span>
                    <span class="id-sub truncate">Audio output</span>
                </span>
                <span class="id-chev" aria-hidden="true">
                    <Icon name="down" size={12} />
                </span>
            </button>
        {/snippet}

        {#snippet center()}
            {#if resume.length > 0}
                <div class="resume" {@attach loadShelf}>
                    {#each resume as card (card.uri)}
                        <button type="button" class="resume-pill" onclick={() => void spotify.play(card.uri)}>
                            {#if card.imageUrl}<img src={card.imageUrl} alt="" width="24" height="24" />{/if}
                            <span class="truncate">{card.name}</span>
                        </button>
                    {/each}
                </div>
            {:else}
                <button
                    type="button"
                    class="slumber-hit"
                    aria-label="Open Music"
                    {@attach loadShelf}
                    onclick={() => onopenmusic?.()}
                >
                    <SlumberHorizon variant="ribbon" />
                </button>
            {/if}
        {/snippet}

        {#snippet right()}
            <VolumeStrip variant="ribbon" />
        {/snippet}
    </BottomBar>
{:else}
    <BottomBar {layout}>
        {#snippet left()}
            <Button
                size="lg"
                class="max-w-full"
                aria-haspopup="menu"
                aria-expanded={menuOpen}
                disabled={sound.devices.length === 0}
                onclick={() => (menuOpen = !menuOpen)}
            >
                <span class="orb size-8">
                    <Icon name={active?.kind ?? "speaker"} size={16} />
                </span>
                <span class="min-w-0">
                    <span class="name truncate">{active?.name ?? "System output"}</span>
                    <span class="what">Output</span>
                </span>
                <Icon name="down" size={14} />
            </Button>
            {#if menuOpen && sound.menuItems.length > 0}
                <Menu
                    items={sound.menuItems}
                    current={sound.current}
                    align="center"
                    readonly={sound.switchFailed}
                    note={sound.switchFailed ? "Change it in Windows sound settings" : ""}
                    onpick={(id) => void sound.pickOutput(id)}
                    onclose={() => (menuOpen = false)}
                />
            {/if}
        {/snippet}

        {#snippet center()}
            <Button
                size={46}
                aria-label={sound.muted ? "Unmute" : "Mute"}
                aria-pressed={sound.muted}
                onclick={() => sound.toggleMute()}
            >
                <Icon name={sound.muted ? "muted" : "speaker"} size={18} />
            </Button>
        {/snippet}

        {#snippet right()}
            <span class="speaker-icon" aria-hidden="true">
                <Icon name={sound.muted ? "muted" : "speaker"} size={14} />
            </span>
            <VolumeSlider {layout} />
            <span class="pct">{sound.percent}%</span>
        {/snippet}
    </BottomBar>
{/if}

<style>
    .resume {
        display: flex;
        justify-content: center;
        gap: 10px;
        min-width: 0;
    }

    .resume-pill {
        display: inline-flex;
        align-items: center;
        gap: 8px;
        min-width: 0;
        max-width: 190px;
        height: 36px;
        padding: 0 12px 0 6px;
        border-radius: 13px;
        corner-shape: superellipse(1.3);
        font: 500 12.5px/1 var(--font-display);
        color: var(--ink);
        cursor: pointer;
        background: color-mix(in oklab, var(--ink) 5%, transparent);
        box-shadow: inset 0 1px 0 color-mix(in oklab, white 9%, transparent);
    }

    .resume-pill img {
        flex: none;
        width: 24px;
        height: 24px;
        border-radius: 7px;
        object-fit: cover;
    }

    .idle-dev {
        display: inline-flex;
        align-items: center;
        gap: 9px;
        height: 44px;
        max-width: 100%;
        padding: 0 11px 0 6px;
        border-radius: 15px;
        corner-shape: superellipse(1.3);
        background: color-mix(in oklab, var(--ink) 5%, transparent);
        box-shadow:
            inset 0 1px 0 color-mix(in oklab, white 9%, transparent),
            inset 0 0 0 1px color-mix(in oklab, white 3.5%, transparent);
        color: var(--ink);
        min-width: 0;
        cursor: pointer;
        transition:
            background-color 140ms ease,
            box-shadow 140ms ease;
    }

    .idle-dev:disabled {
        cursor: default;
        opacity: 0.78;
    }

    .idle-dev.open {
        background: color-mix(in oklab, var(--accent) 10%, color-mix(in oklab, var(--ink) 5%, transparent));
        box-shadow:
            inset 0 1px 0 color-mix(in oklab, var(--accent) 26%, transparent),
            inset 0 0 0 1px color-mix(in oklab, var(--accent) 24%, transparent);
    }

    .id-orb {
        width: 32px;
        height: 32px;
        flex: none;
        border-radius: 999px;
        display: grid;
        place-items: center;
        background: color-mix(in oklab, var(--ink) 7%, transparent);
        color: var(--ink-soft);
    }

    .idle-dev.open .id-orb {
        background: color-mix(in oklab, var(--accent) 18%, transparent);
        color: var(--accent);
    }

    .id-txt {
        display: flex;
        flex-direction: column;
        gap: 1px;
        min-width: 0;
        text-align: left;
    }

    .id-name {
        font: 500 13px/1.15 var(--font-display);
        color: var(--ink);
    }

    .id-sub {
        font: 400 10.5px/1.15 var(--font-sans);
        color: var(--ink-muted);
    }

    .id-chev {
        color: var(--ink-muted);
        flex: none;
        margin-left: 1px;
        display: inline-flex;
    }

    .slumber-hit {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        padding: 6px 4px;
        border-radius: 12px;
        cursor: pointer;
        transition: opacity 140ms ease;
    }

    @media (hover: hover) {
        .idle-dev:not(:disabled):not(.open):hover {
            background: color-mix(in oklab, var(--ink) 8%, transparent);
        }

        .slumber-hit:hover {
            opacity: 0.85;
        }
    }

    @media (prefers-color-scheme: light) {
        .idle-dev {
            background: color-mix(in oklab, white 60%, transparent);
            box-shadow:
                inset 0 1px 0 white,
                inset 0 0 0 1px var(--row-hover);
        }
    }

    @media (prefers-reduced-motion: reduce) {
        .idle-dev,
        .slumber-hit {
            transition-duration: 1ms;
        }
    }

    :global(:root[data-calm="true"]) .idle-dev,
    :global(:root[data-calm="true"]) .slumber-hit {
        transition-duration: 1ms;
    }

    .name {
        display: block;
        text-align: left;
        font: 400 14px/1.2 var(--font-sans);
    }

    .what {
        display: block;
        text-align: left;
        font: 400 11.5px/1.2 var(--font-sans);
        color: var(--ink-muted);
    }

    .speaker-icon {
        color: var(--ink-soft);
        display: inline-flex;
        align-items: center;
    }

    .pct {
        text-align: right;
    }
</style>
