<script lang="ts">
    import { untrack } from "svelte";
    import { currentPosition, trackTiming } from "../modules/media.ts";
    import { media } from "../modules/media.svelte.ts";
    import { mergePlaybackSource } from "../modules/spotify.ts";
    import { spotify } from "../modules/spotify.svelte.ts";
    import { waveform } from "../modules/waveform.svelte.ts";
    import type { Layout } from "../settings.ts";
    import { now } from "../tick.svelte.ts";
    import BottomBar from "./BottomBar.svelte";
    import Icon from "./Icon.svelte";
    import OutputPicker from "./OutputPicker.svelte";
    import Button from "./primitives/Button.svelte";
    import SilkWave from "./SilkWave.svelte";
    import VolumeRing from "./VolumeRing.svelte";
    import VolumeStrip from "./VolumeStrip.svelte";

    let { layout, onopenmusic }: { layout: Layout; onopenmusic?: () => void } = $props();

    let volumeOpen = $state(false);
    let volumeBtn = $state<HTMLButtonElement | null>(null);
    let clockMs = $state(Date.now());

    const session = $derived(media.session);
    const playback = $derived(mergePlaybackSource(session, spotify.player));
    const horizon = $derived(layout === "horizon");
    const durationMs = $derived(playback?.durationMs ?? 0);
    const posMs = $derived(
        playback
            ? currentPosition(
                  playback.positionMs,
                  durationMs,
                  playback.updatedAt,
                  playback.playing,
                  horizon && playback.playing ? Math.max(clockMs, playback.updatedAt) : now("second").getTime(),
              )
            : 0,
    );
    const timing = $derived(trackTiming(posMs, durationMs));
    const wash = $derived(media.coverColor ?? "var(--cover-wash)");
    const isSpotify = $derived(session?.sourceLabel === "Spotify");
    const waveHash = $derived(playback && durationMs > 0 ? playback.trackHash : 0);
    const wavePlaying = $derived(Boolean(session?.playing && durationMs > 0));
    let lastBackfillHash = 0;

    function seekBar(ms: number) {
        const rounded = Math.round(ms);
        if (session?.canSeek && session.durationMs > 0) void media.seek(rounded);
        else if (spotify.connected) void spotify.transport({ type: "seek", ms: rounded });
    }

    function syncRibbon() {
        if (!horizon) return;
        const playing = session?.playing ?? false;
        const hash = waveHash;
        const followOn = wavePlaying;
        const smtcHash = session?.trackHash ?? 0;
        const needsBackfill = isSpotify && (session?.durationMs ?? 0) <= 0;
        const stopFollow = untrack(() => waveform.follow(hash, followOn));
        let backfillTimer = 0;
        if (needsBackfill) {
            spotify.ensureStatus();
            if (spotify.connected && smtcHash !== lastBackfillHash) {
                lastBackfillHash = smtcHash;
                backfillTimer = window.setTimeout(() => void spotify.sync(true), 500);
            }
        }
        let clock = 0;
        if (playing && durationMs > 0) {
            clockMs = Date.now();
            clock = window.setInterval(() => (clockMs = Date.now()), 200);
        }
        return () => {
            if (backfillTimer) clearTimeout(backfillTimer);
            if (clock) clearInterval(clock);
            stopFollow?.();
        };
    }

    function fill(el: HTMLElement) {
        if (!playback) return;
        const duration = playback.durationMs;
        if (duration <= 0) {
            el.style.transform = "scaleX(0)";
            return;
        }
        const cur = currentPosition(playback.positionMs, duration, playback.updatedAt, playback.playing, Date.now());
        const p = Math.min(1, Math.max(0, cur / duration));
        const anim = el.animate([{ transform: `scaleX(${p})` }, { transform: "scaleX(1)" }], {
            duration: Math.max(1, duration - cur),
            fill: "forwards",
        });
        if (!playback.playing) anim.pause();
        return () => anim.cancel();
    }
</script>

{#snippet volumeHeader()}
    <VolumeStrip variant="fluid" />
{/snippet}

{#snippet volumePopover()}
    <OutputPicker
        open={volumeOpen}
        align="end"
        trigger={volumeBtn}
        header={volumeHeader}
        onclose={() => (volumeOpen = false)}
    />
{/snippet}

{#if session}
    {#if horizon}
        <div class="w-full" {@attach syncRibbon}>
            <BottomBar layout="horizon" cols="playing" {wash} popover={volumePopover} onopen={onopenmusic}>
                {#snippet left()}
                    <div class="hm-id">
                        <div class="hm-cover-halo" style:--wash={wash}>
                            {#if media.coverUrl}
                                <img
                                    class="hm-art"
                                    src={media.coverUrl}
                                    alt=""
                                    width="42"
                                    height="42"
                                    decoding="async"
                                />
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
                    </div>
                {/snippet}

                {#snippet center()}
                    {#if durationMs > 0}<span class="hm-time">{timing.elapsed}</span>{/if}
                    <SilkWave
                        variant="ribbon"
                        peaks={waveform.peaks}
                        observed={waveform.observed}
                        trackKey={waveform.loadedHash}
                        playing={session.playing}
                        frac={timing.frac}
                        {durationMs}
                        canSeek={playback?.canSeek ?? false}
                        {wash}
                        onseek={seekBar}
                    />
                    {#if durationMs > 0}<span class="hm-time">{timing.remaining}</span>{/if}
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
        <BottomBar {layout} {wash} onopen={onopenmusic}>
            {#snippet left()}
                <div class="track">
                    {#if media.coverUrl}
                        <img class="cover" src={media.coverUrl} alt="" width="40" height="40" decoding="async" />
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
                {#if durationMs > 0}
                    <span>{timing.elapsed}</span>
                    <div class="prog" aria-hidden="true">
                        <i {@attach fill}></i>
                    </div>
                    <span class="end">{timing.length}</span>
                {/if}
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
        border-radius: 11px;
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
        gap: 5px;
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
            color 140ms var(--ease-fold),
            background-color 140ms var(--ease-fold);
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
        margin-top: 4px;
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
