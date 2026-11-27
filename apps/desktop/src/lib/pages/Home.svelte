<script lang="ts">
    import Shelf, { type Page } from "../island/Shelf.svelte";
    import { media } from "../modules/media.svelte.ts";
    import { stopwatch } from "../modules/stopwatch.svelte.ts";
    import { timer } from "../modules/timer.svelte.ts";
    import { weather } from "../modules/weather.svelte.ts";
    import { settings } from "../settings.svelte.ts";
    import { now } from "../tick.svelte.ts";
    import { clockText, dateLine, parts } from "../time.ts";
    import Anchor from "../ui/Anchor.svelte";
    import Icon from "../ui/Icon.svelte";
    import MusicBar from "../ui/MusicBar.svelte";
    import SoundBar from "../ui/SoundBar.svelte";
    import Widget from "../ui/Widget.svelte";

    type Props = {
        onnavigate: (page: Page) => void;
        onopenlocation: () => void;
        onlook?: (x: number | null, y?: number) => void;
    };
    let { onnavigate, onopenlocation, onlook }: Props = $props();

    const layout = $derived(settings.layout);
    const liveSecond = $derived(timer.status() === "running" || stopwatch.running ? now("second") : now("minute"));
    const nowMs = $derived(liveSecond.getTime());
    const timeParts = $derived(parts(liveSecond));
    const dateText = $derived(dateLine(liveSecond));

    const timerStatus = $derived(timer.status(nowMs));
    const timerLeft = $derived(clockText(timer.left(nowMs)).main);
    const timerEndParts = $derived(parts(new Date(timer.endsAt(nowMs))));
    const timerEndText = $derived(
        timerEndParts.suffix ? `${timerEndParts.main} ${timerEndParts.suffix}` : timerEndParts.main,
    );

    const weatherSummary = $derived(weather.describe(liveSecond));
    const weatherStale = $derived(weather.isStale(nowMs));
    const showWeather = $derived(weather.hasLocation && weatherSummary !== null);
    const showOffer = $derived(settings.weather === "ask" || (settings.weather === "on" && !weather.hasLocation));

    const orbSize = $derived(layout === "horizon" ? 40 : 38);
    const orbIcon = $derived(layout === "horizon" ? 19 : 18);
</script>

{#snippet timerWidget(side: "l" | "r")}
    <Widget
        {side}
        {layout}
        figure={timerStatus === "ready" ? String(timer.preset) : timerLeft}
        unit={timerStatus === "ready" ? "min" : ""}
        figureTone={timerStatus === "running" ? "accent" : "ink"}
    >
        {#snippet lead()}
            <button
                type="button"
                class="pill lit action-orb"
                style:width="{orbSize}px"
                style:height="{orbSize}px"
                aria-label={timerStatus === "running" ? "Pause timer" : "Start timer"}
                onclick={() => timer.toggle()}
            >
                <Icon name={timerStatus === "running" ? "pause" : "play"} size={layout === "horizon" ? 17 : 16} />
            </button>
        {/snippet}
        {#snippet line()}
            {#if timerStatus === "running"}
                Ends {timerEndText}
            {:else if timerStatus === "paused"}
                Paused
            {:else}
                Timer, ready
            {/if}
        {/snippet}
    </Widget>
{/snippet}

{#snippet weatherWidget()}
    {#if weather.data && weatherSummary}
        <Widget
            side="r"
            {layout}
            figure="{weather.temp(weather.data.current.temperature_2m)}°"
            unit={weather.unit === "fahrenheit" ? "F" : "C"}
        >
            {#snippet lead()}
                <div class="sky" style:--sky-warmth="{weatherSummary.warmth}%" style:--orb="{orbSize}px">
                    <Icon name={weatherSummary.icon} size={orbIcon + 3} />
                </div>
            {/snippet}
            {#snippet line()}
                <span class="cond">{weatherSummary.label}</span>
                {#if weatherStale}
                    <span class="detail">{weather.staleText(nowMs)}</span>
                {:else if weatherSummary.detail}
                    <span class="detail">{weatherSummary.detail}</span>
                {/if}
            {/snippet}
        </Widget>
    {/if}
{/snippet}

{#snippet weatherOffer()}
    <Widget side="r" {layout}>
        {#snippet top()}
            <div class="orb" style:width="{orbSize}px" style:height="{orbSize}px">
                <Icon name="pin" size={orbIcon} />
            </div>
            <div class="display offer-title" style:font-size={layout === "horizon" ? "26px" : "22px"}>
                Weather<span class="base"></span>
            </div>
        {/snippet}
        {#snippet line()}
            {#if weather.locationDenied}
                <span class="offer-row">
                    <span class="denied">Location is off ·</span>
                    <button type="button" class="pill lit chip" onclick={onopenlocation}>Choose a place</button>
                </span>
            {:else}
                <span class="offer-row" aria-describedby="weather-offer-note">
                    <span id="weather-offer-note" class="sr-only">
                        Uses your location to fetch the forecast from Open-Meteo.
                    </span>
                    <button type="button" class="pill control chip" onclick={() => weather.dismissOffer()}>
                        Not now
                    </button>
                    <button type="button" class="pill lit chip" onclick={() => void weather.enable()}>
                        {layout === "horizon" ? "Show weather" : "Show"}
                    </button>
                </span>
            {/if}
        {/snippet}
    </Widget>
{/snippet}

{#snippet stopwatchWidget()}
    {@const swText = clockText(stopwatch.elapsed(nowMs)).main}
    <Widget side="r" {layout} figure={swText}>
        {#snippet lead()}
            <button
                type="button"
                class="pill lit action-orb"
                style:width="{orbSize}px"
                style:height="{orbSize}px"
                aria-label={stopwatch.running ? "Pause stopwatch" : "Start stopwatch"}
                onclick={() => stopwatch.toggle()}
            >
                <Icon name={stopwatch.running ? "pause" : "play"} size={layout === "horizon" ? 17 : 16} />
            </button>
        {/snippet}
        {#snippet line()}
            {stopwatch.running ? "Stopwatch, running" : "Stopwatch, ready"}
        {/snippet}
    </Widget>
{/snippet}

<Shelf {layout} page="home" {onnavigate} {onlook}>
    {#snippet left()}
        {@render timerWidget("l")}
    {/snippet}

    {#snippet anchor()}
        <Anchor main={timeParts.main} suffix={timeParts.suffix} />
    {/snippet}

    {#snippet under()}
        <div class="micro">{dateText}</div>
    {/snippet}

    {#snippet right()}
        {#if showWeather}
            {@render weatherWidget()}
        {:else if showOffer}
            {@render weatherOffer()}
        {:else}
            {@render stopwatchWidget()}
        {/if}
    {/snippet}

    {#snippet bottom()}
        {#if media.slot === "music"}
            <MusicBar {layout} />
        {:else if media.slot === "sound"}
            <SoundBar {layout} />
        {/if}
    {/snippet}
</Shelf>

<style>
    .action-orb {
        cursor: pointer;
        flex: none;
    }

    .sky {
        --sky: color-mix(in oklab, var(--sky-warm) var(--sky-warmth), var(--sky-calm));
        position: relative;
        display: grid;
        place-items: center;
        width: var(--orb);
        height: var(--orb);
        flex: none;
        color: color-mix(in oklab, var(--sky) 70%, var(--ink));
        filter: drop-shadow(0 0 10px color-mix(in oklab, var(--sky) 45%, transparent));
        transition: color 450ms ease-out;
    }

    /* The halo spills past the orb so the icon reads as lit sky, not a boxed badge. */
    .sky::before {
        content: "";
        position: absolute;
        inset: -14px;
        z-index: -1;
        border-radius: 999px;
        background: radial-gradient(
            circle closest-side,
            color-mix(in oklab, var(--sky) 34%, transparent),
            color-mix(in oklab, var(--sky) 12%, transparent) 62%,
            transparent
        );
    }

    .cond,
    .detail {
        display: block;
        overflow: hidden;
        text-overflow: ellipsis;
    }

    .cond {
        color: var(--ink-soft);
    }

    .detail {
        margin-top: 3px;
        font-size: 12px;
        color: var(--ink-muted);
    }

    .offer-title {
        font-weight: 450;
        color: var(--ink-soft);
        white-space: nowrap;
    }

    .base {
        display: inline-block;
        width: 0;
        height: 0;
    }

    .offer-row {
        display: inline-flex;
        align-items: center;
        gap: 6px;
    }

    .denied {
        color: var(--ink-muted);
    }

    .chip {
        height: 26px;
        padding: 0 10px;
        font-size: 12px;
        cursor: pointer;
    }
</style>
