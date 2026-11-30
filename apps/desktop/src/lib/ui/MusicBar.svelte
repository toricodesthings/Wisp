<script lang="ts">
    import { untrack } from "svelte";
    import { currentPosition } from "../modules/media.ts";
    import { media } from "../modules/media.svelte.ts";
    import { sound } from "../modules/sound.svelte.ts";
    import { waveform } from "../modules/waveform.svelte.ts";
    import type { Layout } from "../settings.ts";
    import { now } from "../tick.svelte.ts";
    import { clockText } from "../time.ts";
    import BottomBar from "./BottomBar.svelte";
    import Icon from "./Icon.svelte";
    import Menu from "./Menu.svelte";
    import Button from "./primitives/Button.svelte";
    import SilkWave from "./SilkWave.svelte";
    import VolumeRing from "./VolumeRing.svelte";
    import VolumeStrip from "./VolumeStrip.svelte";

    let { layout, onopenmusic }: { layout: Layout; onopenmusic?: () => void } = $props();

    let volumeOpen = $state(false);
    let volumeBtn = $state<HTMLButtonElement | null>(null);
    let clockMs = $state(Date.now());

    const session = $derived(media.session);
    const horizon = $derived(layout === "horizon");
    const posMs = $derived(
        media.positionAt(horizon && session?.playing ? Math.max(clockMs, session.updatedAt) : now("second").getTime()),
    );
    const durationMs = $derived(session?.durationMs ?? 0);
    const frac = $derived(durationMs > 0 ? Math.min(1, Math.max(0, posMs / durationMs)) : 0);
    const timing = $derived({
        elapsed: clockText(posMs).main,
        length: clockText(durationMs).main,
        remaining: durationMs > 0 ? `-${clockText(Math.max(0, durationMs - posMs)).main}` : "0:00",
        frac,
    });
    const wash = $derived(media.coverColor ?? "var(--cover-wash)");
    const isSpotify = $derived(session?.sourceLabel === "Spotify");

    function syncRibbon() {
        if (!horizon) return;
        const playing = session?.playing ?? false;
        const hash = session?.trackHash ?? 0;
        untrack(() => void waveform.loadTrack(hash));
        let raf = 0;
        let poll = 0;
        if (playing) {
            const tick = () => {
                clockMs = Date.now();
                raf = requestAnimationFrame(tick);
            };
            raf = requestAnimationFrame(tick);
            if (hash) poll = window.setInterval(() => void waveform.loadTrack(hash), 150);
        }
        return () => {
            if (raf) cancelAnimationFrame(raf);
            if (poll) clearInterval(poll);
        };
    }

    function fill(el: HTMLElement) {
        if (!session) return;
        const duration = session.durationMs;
        if (duration <= 0) {
            el.style.transform = "scaleX(0)";
            return;
        }
        const cur = currentPosition(session.positionMs, duration, session.updatedAt, session.playing, Date.now());
        const p = Math.min(1, Math.max(0, cur / duration));
        const anim = el.animate([{ transform: `scaleX(${p})` }, { transform: "scaleX(1)" }], {
            duration: Math.max(1, duration - cur),
            fill: "forwards",
        });
        if (!session.playing) anim.pause();
        return () => anim.cancel();
    }
</script>

{#snippet volumeHeader()}
    <VolumeStrip variant="fluid" />
{/snippet}

{#snippet volumePopover()}
    {#if volumeOpen}
        <Menu
            align="end"
            trigger={volumeBtn}
            header={volumeHeader}
            items={sound.menuItems}
            current={sound.current}
            readonly={sound.switchFailed}
            note={sound.switchFailed ? "Change it in Windows sound settings" : ""}
            onpick={(id) => void sound.pickOutput(id)}
            onclose={() => (volumeOpen = false)}
        />
    {/if}
{/snippet}

{#if session}
    {#if horizon}
        <div class="w-full" {@attach syncRibbon}>
            <BottomBar layout="horizon" cols="playing" {wash} popover={volumePopover}>
                {#snippet left()}
                    <button type="button" class="hm-id" aria-label="Open Music" onclick={() => onopenmusic?.()}>
                        <div class="hm-cover-halo" style:--wash={wash}>
                            {#if media.coverUrl}
                                <img class="hm-art" src={media.coverUrl} alt="" width="42" height="42" />
                            {:else}
                                <div class="hm-art placeholder" aria-hidden="true">
                                    <Icon name="music" size={18} />
                                </div>
                            {/if}
                        </div>
                        <div class="hm-meta">
                            <div class="hm-title truncate">{session.title}</div>
                            <div class="hm-sub">
                                <span class="hm-src" aria-hidden="true">
                                    <Icon name={isSpotify ? "spotify" : "music"} size={isSpotify ? 12 : 11} />
                                </span>
                                <span class="truncate">{session.artist || session.sourceLabel || "Windows Media"}</span>
                            </div>
                        </div>
                    </button>
                {/snippet}

                {#snippet center()}
                    <span class="hm-time">{timing.elapsed}</span>
                    <SilkWave
                        variant="ribbon"
                        peaks={waveform.peaks}
                        observed={waveform.observed}
                        frac={timing.frac}
                        {durationMs}
                        canSeek={session.canSeek}
                        {wash}
                        onseek={(ms) => void media.seek(ms)}
                    />
                    <span class="hm-time">{timing.remaining}</span>
                {/snippet}

                {#snippet right()}
                    <div class="hm-ctl">
                        <button
                            type="button"
                            class="hm-step"
                            aria-label="Previous"
                            onclick={() => media.control("previous")}
                        >
                            <Icon name="prev" size={14.5} />
                        </button>
                        <span class="hm-play-halo">
                            <Button
                                variant="lit"
                                size={38}
                                aria-label={session.playing ? "Pause" : "Play"}
                                onclick={() => media.control("toggle")}
                            >
                                <Icon name={session.playing ? "pause" : "play"} size={15} />
                            </Button>
                        </span>
                        <button type="button" class="hm-step" aria-label="Next" onclick={() => media.control("next")}>
                            <Icon name="next" size={14.5} />
                        </button>
                    </div>
                    <span class="hm-div" aria-hidden="true"></span>
                    <VolumeRing bind:button={volumeBtn} open={volumeOpen} ontoggle={() => (volumeOpen = !volumeOpen)} />
                {/snippet}
            </BottomBar>
        </div>
    {:else}
        <BottomBar {layout} {wash}>
            {#snippet left()}
                <div class="track">
                    {#if media.coverUrl}
                        <img class="cover" src={media.coverUrl} alt="" width="40" height="40" />
                    {:else}
                        <div class="cover placeholder" aria-hidden="true">
                            <Icon name="music" size={18} />
                        </div>
                    {/if}
                    <div class="min-w-0">
                        <div class="title truncate">{session.title}</div>
                        {#if session.artist}
                            <div class="artist truncate">{session.artist}</div>
                        {/if}
                    </div>
                </div>
            {/snippet}

            {#snippet center()}
                <Button size={36} aria-label="Previous" onclick={() => media.control("previous")}>
                    <Icon name="next" size={14} class="-scale-x-100" />
                </Button>
                <Button
                    variant="lit"
                    size={46}
                    aria-label={session.playing ? "Pause" : "Play"}
                    onclick={() => media.control("toggle")}
                >
                    <Icon name={session.playing ? "pause" : "play"} size={18} />
                </Button>
                <Button size={36} aria-label="Next" onclick={() => media.control("next")}>
                    <Icon name="next" size={14} />
                </Button>
            {/snippet}

            {#snippet right()}
                <span>{timing.elapsed}</span>
                <div class="prog" aria-hidden="true">
                    <i {@attach fill}></i>
                </div>
                <span class="end">{timing.length}</span>
            {/snippet}
        </BottomBar>
    {/if}
{/if}

<style>
    .hm-id {
        flex: 1;
        min-width: 0;
        display: flex;
        align-items: center;
        gap: 11px;
        text-align: left;
        border-radius: 14px;
        cursor: pointer;
    }

    .hm-cover-halo {
        position: relative;
        flex: none;
    }

    .hm-cover-halo::before {
        content: "";
        position: absolute;
        inset: -11px;
        z-index: 0;
        border-radius: 20px;
        pointer-events: none;
        background: radial-gradient(
            circle closest-side,
            color-mix(in oklab, var(--wash, var(--cover-wash)) 32%, transparent),
            transparent 76%
        );
    }

    .hm-art {
        position: relative;
        z-index: 1;
        display: block;
        width: 42px;
        height: 42px;
        object-fit: cover;
        background: var(--cover-art);
        border-radius: 11px;
        corner-shape: superellipse(1.3);
        box-shadow:
            inset 0 0 0 1px color-mix(in oklab, white 16%, transparent),
            0 10px 22px -10px rgb(0 0 0 / 0.56);
    }

    .hm-art.placeholder {
        display: grid;
        place-items: center;
        color: var(--ink-soft);
    }

    .hm-meta {
        flex: 1;
        min-width: 0;
        display: flex;
        flex-direction: column;
        gap: 2px;
    }

    .hm-title {
        font: 500 14.5px/1.18 var(--font-display);
        letter-spacing: -0.015em;
        color: var(--ink);
    }

    .hm-sub {
        display: flex;
        align-items: center;
        gap: 5px;
        font: 400 11.5px/1.2 var(--font-sans);
        color: var(--ink-muted);
        min-width: 0;
    }

    .hm-src {
        display: inline-flex;
        align-items: center;
        color: var(--ink-muted);
        opacity: 0.85;
        flex: none;
    }

    .hm-time {
        flex: none;
        font: 400 11px/1 var(--font-sans);
        color: var(--ink-muted);
        font-variant-numeric: tabular-nums;
    }

    .hm-ctl {
        display: flex;
        align-items: center;
        gap: 5px;
    }

    .hm-step {
        display: inline-grid;
        place-items: center;
        width: 26px;
        height: 26px;
        border-radius: 999px;
        color: var(--ink-soft);
        cursor: pointer;
        transition:
            color 140ms ease,
            background-color 140ms ease;
    }

    .hm-play-halo {
        position: relative;
        display: inline-grid;
        place-items: center;
        flex: none;
    }

    .hm-play-halo::before {
        content: "";
        position: absolute;
        inset: -11px;
        border-radius: 999px;
        pointer-events: none;
        background: radial-gradient(
            circle closest-side,
            color-mix(in oklab, var(--accent) 26%, transparent),
            transparent 75%
        );
    }

    .hm-play-halo > :global(*) {
        position: relative;
        z-index: 1;
    }

    .hm-div {
        width: 1px;
        height: 18px;
        border-radius: 1px;
        background: color-mix(in oklab, var(--ink) 12%, transparent);
        flex: none;
    }

    @media (hover: hover) {
        .hm-step:hover {
            color: var(--ink);
            background: var(--row-hover);
        }
    }

    @media (prefers-color-scheme: light) {
        .hm-cover-halo::before {
            background: radial-gradient(
                circle closest-side,
                color-mix(in oklab, var(--wash, var(--cover-wash)) 20%, transparent),
                transparent 76%
            );
        }

        .hm-art {
            box-shadow:
                inset 0 0 0 1px color-mix(in oklab, white 65%, transparent),
                0 10px 20px -10px rgb(0 0 0 / 0.22);
        }

        .hm-play-halo::before {
            background: radial-gradient(
                circle closest-side,
                color-mix(in oklab, var(--accent) 16%, transparent),
                transparent 75%
            );
        }

        .hm-div {
            background: color-mix(in oklab, var(--ink) 14%, transparent);
        }
    }

    @media (prefers-reduced-motion: reduce) {
        .hm-step {
            transition-duration: 1ms;
        }
    }

    :global(:root[data-calm="true"]) .hm-step {
        transition-duration: 1ms;
    }

    .track {
        display: flex;
        align-items: center;
        gap: 12px;
        min-width: 0;
    }

    .cover {
        width: 40px;
        height: 40px;
        flex: none;
        border-radius: 10px;
        object-fit: cover;
        box-shadow: inset 0 0 0 1px rgb(255 255 255 / 0.12);
    }

    .cover.placeholder {
        display: grid;
        place-items: center;
        color: var(--ink-soft);
        background: var(--cover-art);
    }

    .title {
        font-size: 14px;
        color: var(--ink);
    }

    .artist {
        font-size: 12px;
        color: var(--ink-muted);
        margin-top: 2px;
    }

    .prog {
        width: 100%;
        position: relative;
        height: 3px;
        border-radius: 3px;
        background: var(--track);
        overflow: hidden;
    }

    .prog i {
        position: absolute;
        inset: 0;
        border-radius: 3px;
        background: var(--ink-soft);
        transform-origin: left center;
        transform: scaleX(0);
    }

    .end {
        text-align: right;
    }
</style>
