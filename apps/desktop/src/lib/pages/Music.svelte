<script lang="ts">
    import { untrack } from "svelte";
    import Shelf, { type Page } from "../island/Shelf.svelte";
    import type { EmotionName } from "../mascot/rig.ts";
    import { media } from "../modules/media.svelte.ts";
    import { waveform } from "../modules/waveform.svelte.ts";
    import { now } from "../tick.svelte.ts";
    import { clockText } from "../time.ts";
    import Icon from "../ui/Icon.svelte";
    import MusicDock from "../ui/MusicDock.svelte";
    import Button from "../ui/primitives/Button.svelte";
    import SilkWave from "../ui/SilkWave.svelte";
    import SlumberHorizon from "../ui/SlumberHorizon.svelte";

    type Props = {
        onnavigate: (page: Page) => void;
        onlook?: (x: number | null, y?: number) => void;
        onfeel?: (emotion: EmotionName | null) => void;
    };

    let { onnavigate, onlook, onfeel }: Props = $props();

    const session = $derived(media.session);
    const posMs = $derived(media.positionAt(now("second").getTime()));
    const durationMs = $derived(session?.durationMs ?? 0);
    const frac = $derived(durationMs > 0 ? Math.min(1, Math.max(0, posMs / durationMs)) : 0);
    const elapsedText = $derived(clockText(posMs).main);
    const remainingText = $derived(durationMs > 0 ? `-${clockText(Math.max(0, durationMs - posMs)).main}` : "0:00");
    const wash = $derived(media.coverColor ?? "var(--cover-wash)");
    const isSpotifySource = $derived(session?.sourceLabel === "Spotify");

    function watchLevels() {
        return waveform.watchReactive();
    }

    function syncTrackWaveform() {
        const hash = session?.trackHash ?? 0;
        const playing = session?.playing ?? false;
        untrack(() => void waveform.loadTrack(hash));
        if (!hash || !playing) return;
        const id = window.setInterval(() => void waveform.loadTrack(hash), 500);
        return () => clearInterval(id);
    }

    const targetFeel = $derived<EmotionName | null>(!session ? "drowsy" : session.playing ? "content" : null);

    function syncFeel() {
        const next = targetFeel;
        untrack(() => onfeel?.(next));
        return () => untrack(() => onfeel?.(null));
    }
</script>

<Shelf layout="horizon" page="music" wide compactBottom {onnavigate} {onlook}>
    {#snippet backdrop()}
        {#if session}
            <div class="cover-atmos" style:--wash={wash}></div>
        {:else}
            <div class="sanctuary-atmos"></div>
        {/if}
    {/snippet}

    {#snippet body()}
        <div
            class={["stage", !session && "compact"]}
            {@attach watchLevels}
            {@attach syncTrackWaveform}
            {@attach syncFeel}
        >
            {#if session}
                <div class={["hero-band", !isSpotifySource && "solo"]}>
                    <div class="hero-main">
                        <div class="art-halo" style:--wash={wash}>
                            {#if media.coverUrl}
                                <img class="art" src={media.coverUrl} alt="" width="86" height="86" />
                            {:else}
                                <div class="art placeholder" aria-hidden="true">
                                    <Icon name="music" size={28} />
                                </div>
                            {/if}
                        </div>
                        <div class="meta">
                            <span class="source-tag">
                                <Icon name={isSpotifySource ? "spotify" : "music"} size={isSpotifySource ? 16 : 14} />
                                <span>{session.sourceLabel || "Windows Media"}</span>
                            </span>
                            <div class="title-row">
                                <div class="title truncate">{session.title}</div>
                            </div>
                            {#if session.artist || session.album}
                                <div class="artist-line truncate">
                                    {session.artist}{#if session.artist && session.album}<span
                                            class="sep"
                                            aria-hidden="true">·</span
                                        >{/if}{#if session.album}<span class="album">{session.album}</span>{/if}
                                </div>
                            {/if}
                        </div>
                    </div>
                </div>

                <div class="silk-block">
                    <SilkWave
                        peaks={waveform.peaks}
                        observed={waveform.observed}
                        bars16={waveform.bars16}
                        playing={session.playing}
                        {frac}
                        {durationMs}
                        canSeek={session.canSeek}
                        {wash}
                        onseek={(ms) => void media.seek(ms)}
                    />
                    <div class="silk-times">
                        <span>{elapsedText}</span>
                        <span>{remainingText}</span>
                    </div>
                </div>

                <div class="transport-row">
                    <button
                        type="button"
                        class="ghost-btn"
                        aria-label="Previous"
                        onclick={() => media.control("previous")}
                    >
                        <Icon name="prev" size={19} />
                    </button>
                    <Button
                        variant="lit"
                        size={46}
                        aria-label={session.playing ? "Pause" : "Play"}
                        onclick={() => media.control("toggle")}
                    >
                        <Icon name={session.playing ? "pause" : "play"} size={18} />
                    </Button>
                    <button type="button" class="ghost-btn" aria-label="Next" onclick={() => media.control("next")}>
                        <Icon name="next" size={19} />
                    </button>
                </div>
            {:else}
                <div class="sanctuary">
                    <div class="sanctuary-head">
                        <div class="medallion-wrap" aria-hidden="true">
                            <SlumberHorizon />
                            <div class="hearth-medallion">
                                <Icon name="music" size={21} />
                            </div>
                        </div>
                        <div class="sanctuary-title">Quiet on the desk</div>
                        <div class="sanctuary-sub">Play music in any app to see it here</div>
                    </div>
                </div>
            {/if}
        </div>
    {/snippet}

    {#snippet bottom()}
        <MusicDock />
    {/snippet}
</Shelf>

<style>
    .cover-atmos {
        --music-wash-op: 16%;
        position: absolute;
        inset: 0;
        z-index: -1;
        pointer-events: none;
        border-radius: inherit;
        background:
            radial-gradient(
                62% 72% at 36% 46%,
                color-mix(in oklab, var(--wash, var(--cover-wash)) var(--music-wash-op), transparent),
                transparent 72%
            ),
            radial-gradient(48% 55% at 64% 88%, color-mix(in oklab, var(--accent) 7%, transparent), transparent 75%);
        mask-image: linear-gradient(to bottom, transparent 46px, black 130px);
    }

    .sanctuary-atmos {
        position: absolute;
        inset: 0;
        z-index: -1;
        pointer-events: none;
        border-radius: inherit;
        background: radial-gradient(
            40% 56% at 50% 42%,
            color-mix(in oklab, var(--accent) 6.5%, transparent),
            transparent 72%
        );
        mask-image: linear-gradient(to bottom, transparent 44px, black 112px);
    }

    .stage {
        position: relative;
        width: 100%;
        max-width: 688px;
        height: 268px;
        margin: 8px auto 0;
        display: flex;
        flex-direction: column;
        justify-content: space-between;
    }

    .stage.compact {
        height: 152px;
        margin-top: 4px;
    }

    .hero-band {
        width: 100%;
        max-width: 632px;
        margin: 6px auto 0;
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 20px;
    }

    .hero-band.solo {
        justify-content: center;
    }

    .hero-main {
        flex: 1;
        min-width: 0;
        display: flex;
        align-items: center;
        gap: 18px;
    }

    .hero-band.solo .hero-main {
        flex: 0 1 auto;
        max-width: 520px;
    }

    .art-halo {
        position: relative;
        flex: none;
    }

    .art-halo::before {
        content: "";
        position: absolute;
        inset: -16px;
        z-index: -1;
        border-radius: 30px;
        background: radial-gradient(
            circle closest-side,
            color-mix(in oklab, var(--wash, var(--cover-wash)) 32%, transparent),
            transparent 76%
        );
    }

    .art {
        display: block;
        width: 86px;
        height: 86px;
        flex: none;
        border-radius: 18px;
        corner-shape: superellipse(1.3);
        object-fit: cover;
        background: var(--cover-art);
        box-shadow:
            inset 0 0 0 1px color-mix(in oklab, white 16%, transparent),
            0 14px 30px -12px rgb(0 0 0 / 0.58);
    }

    .art.placeholder {
        display: grid;
        place-items: center;
        color: var(--ink-soft);
    }

    .meta {
        flex: 1;
        min-width: 0;
        display: flex;
        flex-direction: column;
        gap: 5px;
    }

    .source-tag {
        display: inline-flex;
        align-items: center;
        gap: 6px;
        font: 500 12.5px/1 var(--font-sans);
        letter-spacing: 0.01em;
        color: var(--ink-soft);
    }

    .title-row {
        display: flex;
        align-items: center;
        gap: 8px;
        min-width: 0;
    }

    .title {
        font: 500 24.5px/1.12 var(--font-display);
        letter-spacing: -0.02em;
        color: var(--ink);
    }

    .artist-line {
        font: 400 13.5px/1.25 var(--font-sans);
        color: var(--ink-soft);
    }

    .artist-line .sep {
        color: var(--ink-muted);
        margin: 0 6px;
    }

    .artist-line .album {
        color: var(--ink-muted);
    }

    .silk-block {
        width: 100%;
        max-width: 632px;
        margin: 0 auto;
        display: flex;
        flex-direction: column;
        gap: 5px;
    }

    .silk-times {
        display: flex;
        justify-content: space-between;
        font: 400 11.5px/1 var(--font-sans);
        color: var(--ink-muted);
        font-variant-numeric: tabular-nums;
    }

    .transport-row {
        display: flex;
        align-items: center;
        justify-content: center;
        gap: 28px;
        padding-bottom: 4px;
    }

    .ghost-btn {
        display: inline-grid;
        place-items: center;
        width: 36px;
        height: 36px;
        border-radius: 999px;
        color: var(--ink-soft);
        cursor: pointer;
        transition:
            color 140ms ease,
            background-color 140ms ease;
    }

    @media (hover: hover) {
        .ghost-btn:hover {
            color: var(--ink);
            background: var(--row-hover);
        }
    }

    .sanctuary {
        position: relative;
        flex: 1;
        display: flex;
        flex-direction: column;
        align-items: center;
        justify-content: center;
        text-align: center;
    }

    .sanctuary-head {
        position: relative;
        z-index: 1;
        display: flex;
        flex-direction: column;
        align-items: center;
        gap: 5px;
    }

    .medallion-wrap {
        position: relative;
        display: grid;
        place-items: center;
        width: 46px;
        height: 46px;
        margin-bottom: 10px;
    }

    .hearth-medallion {
        position: relative;
        z-index: 1;
        width: 46px;
        height: 46px;
        border-radius: 999px;
        display: grid;
        place-items: center;
        color: var(--accent);
        background: radial-gradient(
            circle at 50% 30%,
            color-mix(in oklab, var(--accent) 16%, transparent),
            color-mix(in oklab, var(--ink) 5%, transparent) 72%
        );
        box-shadow:
            inset 0 1px 0 color-mix(in oklab, white 18%, transparent),
            inset 0 0 0 1px color-mix(in oklab, var(--accent) 22%, var(--glass-edge)),
            0 0 22px -6px color-mix(in oklab, var(--accent) 26%, transparent);
    }

    .hearth-medallion::before {
        content: "";
        position: absolute;
        inset: -9px;
        border-radius: 999px;
        border: 1px solid color-mix(in oklab, var(--accent) 15%, transparent);
        mask-image: radial-gradient(circle, black 55%, transparent 100%);
    }

    .sanctuary-title {
        font: 500 20.5px/1.15 var(--font-display);
        letter-spacing: -0.015em;
        color: var(--ink);
    }

    .sanctuary-sub {
        font: 400 12.5px/1.3 var(--font-sans);
        color: var(--ink-muted);
    }

    @media (prefers-color-scheme: light) {
        .cover-atmos {
            --music-wash-op: 13%;
        }

        .sanctuary-atmos {
            background: radial-gradient(
                40% 56% at 50% 42%,
                color-mix(in oklab, var(--accent) 5%, transparent),
                transparent 72%
            );
        }

        .art-halo::before {
            background: radial-gradient(
                circle closest-side,
                color-mix(in oklab, var(--wash, var(--cover-wash)) 22%, transparent),
                transparent 76%
            );
        }

        .art {
            box-shadow:
                inset 0 0 0 1px color-mix(in oklab, white 65%, transparent),
                0 12px 24px -10px rgb(0 0 0 / 0.22);
        }

        .hearth-medallion {
            background: radial-gradient(
                circle at 50% 30%,
                color-mix(in oklab, var(--accent) 16%, transparent),
                color-mix(in oklab, white 68%, transparent) 74%
            );
            box-shadow:
                inset 0 1px 0 white,
                inset 0 0 0 1px color-mix(in oklab, var(--accent) 22%, var(--glass-edge)),
                0 10px 24px -8px color-mix(in oklab, var(--accent) 24%, transparent);
        }
    }

    @media (prefers-reduced-motion: reduce) {
        .ghost-btn {
            transition-duration: 1ms;
        }
    }

    :global(:root[data-calm="true"]) .ghost-btn {
        transition-duration: 1ms;
    }
</style>
