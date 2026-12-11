<script lang="ts">
    import { MediaQuery } from "svelte/reactivity";
    import Shelf, { type Page } from "../island/Shelf.svelte";
    import { solarSummary, type ClockTool } from "../modules/clock.ts";
    import { weatherWash } from "../modules/home.ts";
    import { media } from "../modules/media.svelte.ts";
    import { stopwatch } from "../modules/stopwatch.svelte.ts";
    import { timer } from "../modules/timer.svelte.ts";
    import { weather } from "../modules/weather.svelte.ts";
    import { lean, wmo } from "../modules/weather.ts";
    import { settings } from "../settings.svelte.ts";
    import { now } from "../tick.svelte.ts";
    import { clockDate, clockText, dateLine, parts } from "../time.ts";
    import Anchor from "../ui/Anchor.svelte";
    import Atmos from "../ui/Atmos.svelte";
    import CelestialCrest from "../ui/CelestialCrest.svelte";
    import Halo from "../ui/Halo.svelte";
    import HomeAlcove from "../ui/HomeAlcove.svelte";
    import Icon from "../ui/Icon.svelte";
    import MusicBar from "../ui/MusicBar.svelte";
    import Button from "../ui/primitives/Button.svelte";
    import Skeleton from "../ui/primitives/Skeleton.svelte";
    import RadialDial from "../ui/RadialDial.svelte";
    import SoundBar from "../ui/SoundBar.svelte";
    import WeatherGlyph from "../ui/WeatherGlyph.svelte";
    import WeatherMedallion from "../ui/WeatherMedallion.svelte";
    import Widget from "../ui/Widget.svelte";

    type Props = {
        onnavigate: (page: Page) => void;
        onopenclock: (tool: ClockTool) => void;
        onopenlocation: () => void;
        onlook?: (x: number | null, y?: number) => void;
    };
    let { onnavigate, onopenclock, onopenlocation, onlook }: Props = $props();

    const light = new MediaQuery("(prefers-color-scheme: light)");
    const isDay = $derived(light.current);
    const mode = $derived(isDay ? "day" : "dark");

    const layout = $derived(settings.layout);
    const liveSecond = $derived(
        timer.status() === "running" || stopwatch.running || (layout === "horizon" && settings.clockFace === "analog")
            ? now("second")
            : now("minute"),
    );
    const nowMs = $derived(liveSecond.getTime());
    const timeParts = $derived(parts(liveSecond, undefined, settings.clockFormat));
    const dateText = $derived(dateLine(liveSecond));
    const clockDateText = $derived(clockDate(liveSecond));
    const hours = $derived(liveSecond.getHours() + liveSecond.getMinutes() / 60 + liveSecond.getSeconds() / 3600);

    const timerStatus = $derived(timer.status(nowMs));
    const timerLeft = $derived(clockText(timer.left(nowMs)).main);
    const timerFrac = $derived(timer.progress(nowMs));
    const timerWholeMin = $derived(timer.state.durationMs % 60_000 === 0 ? timer.state.durationMs / 60_000 : null);
    const timerEndParts = $derived(parts(new Date(timer.endsAt(nowMs)), undefined, settings.clockFormat));
    const timerEndText = $derived(
        timerEndParts.suffix ? `${timerEndParts.main} ${timerEndParts.suffix}` : timerEndParts.main,
    );

    const swElapsedMs = $derived(stopwatch.elapsed(nowMs));
    const swCurrentLapMs = $derived(stopwatch.currentLap(nowMs));
    const swChronoLaps = $derived([...stopwatch.laps].reverse());
    const swBest = $derived(stopwatch.best());
    const swBestText = $derived(swBest !== null ? clockText(swBest).main : null);
    const swText = $derived(clockText(swElapsedMs).main);

    const weatherSummary = $derived(weather.describe(liveSecond));
    const weatherStale = $derived(weather.isStale(nowMs));
    const showWeather = $derived(weather.hasLocation && weatherSummary !== null);
    const showOffer = $derived(
        settings.weather === "ask" || (settings.weather === "on" && !weather.hasLocation && !weather.pending),
    );

    const solar = $derived(
        weather.hasLocation && weather.data?.daily
            ? solarSummary(weather.data.daily, liveSecond, "", undefined, settings.clockFormat)
            : null,
    );
    const currentWmo = $derived(weather.data ? wmo(weather.data.current.weather_code) : null);
    const todayLo = $derived(weather.data?.daily.temperature_2m_min[0] ?? weather.data?.current.temperature_2m ?? 0);
    const todayHi = $derived(weather.data?.daily.temperature_2m_max[0] ?? weather.data?.current.temperature_2m ?? 0);
    const weekDays = $derived(weather.week);
    const weekScale = $derived(
        weekDays.length > 0
            ? { min: Math.min(...weekDays.map((d) => d.low)), max: Math.max(...weekDays.map((d) => d.high)) }
            : { min: todayLo, max: todayHi },
    );
    const currentHour = $derived(weather.hours(liveSecond, 0)[0] ?? null);
    const precipPct = $derived(currentHour?.precip ?? weather.data?.daily.precipitation_probability_max[0] ?? 0);
    const precipPhase = $derived(currentWmo?.phase ?? currentHour?.phase ?? "rain");
    const wxTemp = $derived(weather.data ? weather.temp(weather.data.current.temperature_2m) : 0);
    const wxTempText = $derived(`${wxTemp < 0 ? "−" : ""}${Math.abs(wxTemp)}°`);
    const wxUnit = $derived(weather.unit === "fahrenheit" ? "F" : "C");
    const wxWash = $derived(currentWmo ? weatherWash(currentWmo.glyph) : "var(--sky-calm)");
    const wxWindLean = $derived(weather.wind ? lean(weather.wind.kmh, weather.wind.from) : 0);

    const orbSize = 38;
    const orbIcon = 18;
</script>

{#snippet bottomBar()}
    {@const slot = media.slotFor(layout)}
    {#if settings.pagesOff.includes("music")}
        <!-- Music is turned off in Settings -->
    {:else if slot === "music"}
        <MusicBar {layout} onopenmusic={() => onnavigate("music")} />
    {:else if slot === "sound"}
        <SoundBar {layout} onopenmusic={() => onnavigate("music")} />
    {/if}
{/snippet}

{#snippet timerAlcove(side: "l" | "r")}
    {@const running = timerStatus === "running"}
    <HomeAlcove
        {side}
        wash="var(--accent)"
        washActive={running}
        label="Open Timer"
        onclick={() => onopenclock("timer")}
    >
        {#snippet dial()}
            <RadialDial
                kind="timer"
                status={timerStatus}
                frac={timerFrac}
                {isDay}
                ariaLabel={running ? "Pause timer" : "Start timer"}
                ontoggle={() => timer.toggle()}
            />
        {/snippet}
        <div class={["display fig", running && "acc"]}>
            {#if timerStatus === "ready" && timerWholeMin !== null}
                {timerWholeMin}<span class="u">min</span>
            {:else}
                {timerLeft}
            {/if}
        </div>
        <div class="sub-line">
            {#if running}
                Ends {timerEndText}
            {:else if timerStatus === "paused"}
                Paused
            {:else}
                Timer
            {/if}
        </div>
    </HomeAlcove>
{/snippet}

{#snippet stopwatchAlcove(side: "l" | "r")}
    <HomeAlcove
        {side}
        wash="var(--accent)"
        washActive={stopwatch.running}
        label="Open Stopwatch"
        onclick={() => onopenclock("stopwatch")}
    >
        {#snippet dial()}
            <RadialDial
                kind="stopwatch"
                running={stopwatch.running}
                lapsChronoMs={swChronoLaps}
                liveMs={swCurrentLapMs}
                bestMs={swBest}
                {isDay}
                ariaLabel={stopwatch.running ? "Pause stopwatch" : "Start stopwatch"}
                ontoggle={() => stopwatch.toggle()}
            />
        {/snippet}
        <div class={["display fig", stopwatch.running && "acc"]}>{swText}</div>
        <div class="sub-line">
            {#if stopwatch.laps.length > 0 && swBestText}
                Lap {stopwatch.laps.length + 1} · Best {swBestText}
            {:else if stopwatch.running}
                Running
            {:else}
                Stopwatch
            {/if}
        </div>
    </HomeAlcove>
{/snippet}

{#snippet weatherPending(side: "l" | "r")}
    <HomeAlcove {side} pending>
        <div class="display fig" role="status" aria-label="Loading weather"><Skeleton w="2.4ch" h="0.7em" /></div>
        <div class="sub-line"><Skeleton w="7em" /></div>
    </HomeAlcove>
{/snippet}

{#snippet weatherAlcove(side: "l" | "r")}
    {#if weather.pending}
        {@render weatherPending(side)}
    {:else if weather.data && currentWmo}
        {@const data = weather.data}
        <HomeAlcove
            {side}
            wash={wxWash}
            washActive={true}
            stale={weatherStale}
            label="Open Weather"
            onclick={() => onnavigate("weather")}
        >
            {#snippet backdrop()}
                {#if currentWmo.sky}
                    <Atmos sky={currentWmo.sky} lean={wxWindLean} still={weatherStale} variant="alcove" {side} />
                {/if}
            {/snippet}
            {#snippet dial()}
                <WeatherMedallion
                    temp={data.current.temperature_2m}
                    lo={todayLo}
                    hi={todayHi}
                    scaleMin={weekScale.min}
                    scaleMax={weekScale.max}
                    glyph={currentWmo.glyph}
                    {mode}
                />
            {/snippet}
            <div class="display fig">{wxTempText}<span class="deg-u">{wxUnit}</span></div>
            <div class="sub-line">
                {#if weatherStale}
                    {weather.staleText(nowMs)}
                {:else}
                    <span class="sub-cond">{currentWmo.label}</span>
                    {#if precipPct >= 30}
                        <span class="sub-dot">·</span>
                        <span class={["sub-p", precipPhase === "snow" && "snow"]}>
                            <WeatherGlyph name={precipPhase === "snow" ? "flake" : "drop"} size={12} />{precipPct}%
                        </span>
                    {/if}
                {/if}
            </div>
        </HomeAlcove>
    {/if}
{/snippet}

{#snippet offerActions()}
    <span class="offer-row" aria-describedby="weather-offer-note">
        <span id="weather-offer-note" class="sr-only"> Uses your location to fetch the forecast from Open-Meteo. </span>
        <Button size="chip" onclick={() => weather.dismissOffer()}>Not now</Button>
        <Button variant="lit" size="chip" onclick={() => void weather.enable()}>Show</Button>
    </span>
{/snippet}

{#snippet weatherOfferAlcove(side: "l" | "r")}
    <HomeAlcove {side}>
        {#snippet dial()}
            <div class="orb offer-medallion">
                <Icon name="pin" size={20} />
            </div>
        {/snippet}
        <div class="display fig offer-fig">Weather</div>
        {#if weather.locationDenied}
            <div class="offer-row">
                <Button variant="lit" size="chip" onclick={onopenlocation}>Choose a place</Button>
            </div>
        {:else}
            {@render offerActions()}
        {/if}
    </HomeAlcove>
{/snippet}

{#snippet timerWidget(side: "l" | "r")}
    <Widget
        {side}
        {layout}
        figure={timerStatus === "ready" ? String(timer.preset) : timerLeft}
        unit={timerStatus === "ready" ? "min" : ""}
        figureTone={timerStatus === "running" ? "accent" : "ink"}
    >
        {#snippet lead()}
            <Button
                variant="lit"
                size={orbSize}
                aria-label={timerStatus === "running" ? "Pause timer" : "Start timer"}
                onclick={() => timer.toggle()}
            >
                <Icon name={timerStatus === "running" ? "pause" : "play"} size={16} />
            </Button>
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
    {#if weather.pending}
        <Widget side="r" {layout} pending />
    {:else if weather.data && weatherSummary}
        <Widget side="r" {layout} figure="{weather.temp(weather.data.current.temperature_2m)}°" unit={wxUnit}>
            {#snippet lead()}
                <Halo
                    sky="color-mix(in oklab, var(--sky-warm) {weatherSummary.warmth}%, var(--sky-calm))"
                    size={orbSize}
                >
                    <Icon name={weatherSummary.icon} size={orbIcon + 3} />
                </Halo>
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
            <div class="display offer-title">
                Weather<span class="base"></span>
            </div>
        {/snippet}
        {#snippet line()}
            {#if weather.locationDenied}
                <span class="offer-row">
                    <span class="denied">Location is off ·</span>
                    <Button variant="lit" size="chip" onclick={onopenlocation}>Choose a place</Button>
                </span>
            {:else}
                {@render offerActions()}
            {/if}
        {/snippet}
    </Widget>
{/snippet}

{#snippet stopwatchWidget()}
    <Widget side="r" {layout} figure={swText}>
        {#snippet lead()}
            <Button
                variant="lit"
                size={orbSize}
                aria-label={stopwatch.running ? "Pause stopwatch" : "Start stopwatch"}
                onclick={() => stopwatch.toggle()}
            >
                <Icon name={stopwatch.running ? "pause" : "play"} size={16} />
            </Button>
        {/snippet}
        {#snippet line()}
            {stopwatch.running ? "Stopwatch, running" : "Stopwatch, ready"}
        {/snippet}
    </Widget>
{/snippet}

{#if layout === "horizon"}
    <Shelf layout="horizon" page="home" wide compactBottom {onnavigate} {onlook} bottom={bottomBar}>
        {#snippet body()}
            <div class="stage">
                {@render timerAlcove("l")}
                <CelestialCrest
                    time={{
                        main: timeParts.main,
                        suffix: timeParts.suffix,
                        h: liveSecond.getHours(),
                        m: liveSecond.getMinutes(),
                        s: liveSecond.getSeconds(),
                        hours,
                    }}
                    dateText={clockDateText}
                    {solar}
                    face={settings.clockFace}
                    {isDay}
                    ontoggleface={() => (settings.clockFace = settings.clockFace === "analog" ? "digital" : "analog")}
                />
                {#if showWeather || weather.pending}
                    {@render weatherAlcove("r")}
                {:else if showOffer}
                    {@render weatherOfferAlcove("r")}
                {:else}
                    {@render stopwatchAlcove("r")}
                {/if}
            </div>
        {/snippet}
    </Shelf>
{:else}
    <Shelf {layout} page="home" {onnavigate} {onlook} bottom={bottomBar}>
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
            {#if showWeather || weather.pending}
                {@render weatherWidget()}
            {:else if showOffer}
                {@render weatherOffer()}
            {:else}
                {@render stopwatchWidget()}
            {/if}
        {/snippet}
    </Shelf>
{/if}

<style>
    .stage {
        position: relative;
        width: 736px;
        height: 138px;
        margin: 0 auto;
        display: grid;
        grid-template-columns: minmax(0, 1fr) 204px minmax(0, 1fr);
        gap: 20px;
        align-items: center;
    }

    .fig {
        font-size: var(--t-xl);
        font-weight: 450;
        line-height: 1;
        white-space: nowrap;
        color: var(--ink);
    }

    .fig.acc {
        color: var(--accent);
    }

    .fig .u {
        font-size: var(--t-sm);
        font-weight: 400;
        color: var(--ink-muted);
        margin-left: 4px;
        letter-spacing: 0;
    }

    .fig .deg-u {
        margin-left: -1px;
        letter-spacing: -0.02em;
    }

    .offer-fig {
        font-size: var(--t-lg);
        color: var(--ink-soft);
    }

    .offer-medallion {
        width: 46px;
        height: 46px;
        box-shadow: inset 0 1px 0 var(--glass-rim);
    }

    .sub-line {
        display: inline-flex;
        align-items: center;
        gap: 4px;
        font: 400 var(--t-xs)/1.2 var(--font-sans);
        color: var(--ink-soft);
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
        max-width: 100%;
    }

    .sub-cond {
        overflow: hidden;
        text-overflow: ellipsis;
    }

    .sub-dot {
        color: var(--ink-muted);
        opacity: 0.65;
        flex: none;
    }

    .sub-p {
        display: inline-flex;
        align-items: center;
        gap: 2px;
        flex: none;
        font-weight: 600;
        color: var(--wx-rain);
    }

    .sub-p.snow {
        color: var(--wx-snow);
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
        margin-top: 4px;
        font-size: var(--t-xs);
        color: var(--ink-muted);
    }

    .offer-title {
        font-size: var(--t-lg);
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
        gap: 8px;
    }

    .denied {
        color: var(--ink-muted);
    }
</style>
