<script lang="ts">
    import { MediaQuery } from "svelte/reactivity";
    import Shelf, { type Page } from "../island/Shelf.svelte";
    import { REACTIONS, skyMood, type Reaction } from "../mascot/mood.ts";
    import type { EmotionName } from "../mascot/rig.ts";
    import { pct, ramp } from "../modules/sky.ts";
    import { weather } from "../modules/weather.svelte.ts";
    import { compass, lean, wmo } from "../modules/weather.ts";
    import { settings } from "../settings.svelte.ts";
    import { now } from "../tick.svelte.ts";
    import { parts } from "../time.ts";
    import Anchor from "../ui/Anchor.svelte";
    import Atmos from "../ui/Atmos.svelte";
    import Halo from "../ui/Halo.svelte";
    import Icon from "../ui/Icon.svelte";
    import Button from "../ui/primitives/Button.svelte";
    import SkyChart from "../ui/SkyChart.svelte";
    import WeatherGlyph from "../ui/WeatherGlyph.svelte";
    import Widget from "../ui/Widget.svelte";

    type Props = {
        onnavigate: (page: Page) => void;
        onlook?: (x: number | null, y?: number) => void;
        onfeel: (emotion: EmotionName | null) => void;
        oncue: (reaction: Reaction | null) => void;
    };
    let { onnavigate, onlook, onfeel, oncue }: Props = $props();

    const light = new MediaQuery("(prefers-color-scheme: light)");
    const mode = $derived(light.current ? "day" : "dark");
    const clock = $derived(now("minute"));
    const nowMs = $derived(clock.getTime());

    const data = $derived(weather.data);
    const stale = $derived(weather.isStale(nowMs));
    const current = $derived(data ? wmo(data.current.weather_code) : null);
    const wind = $derived(weather.wind);
    const days = $derived(weather.week);
    const scale = $derived({ min: Math.min(...days.map((d) => d.low)), max: Math.max(...days.map((d) => d.high)) });
    const next = $derived(weather.next(clock));
    const nextAt = $derived(next ? parts(new Date(next.time), undefined, settings.clockFormat) : null);

    let pick = $state(0);
    let hovered = $state<number | null>(null);
    let hoverSlot = $state(0);
    let hoverGlide = $state(false);
    const hours = $derived(weather.hours(clock, pick));
    let lastDay: number | null = null;
    let lastCueAt: number | null = null;

    function enterDay(i: number) {
        const fresh = hovered === null;
        hoverSlot = i;
        hovered = i;
        if (fresh) {
            hoverGlide = false;
            requestAnimationFrame(() => {
                if (hovered !== null) hoverGlide = true;
            });
        }
    }

    function leaveWeek() {
        hovered = null;
        hoverGlide = false;
    }

    const dayName = (iso: string, weekday: "short" | "long") =>
        new Intl.DateTimeFormat(undefined, { weekday }).format(new Date(iso));
    const word = (phase: "rain" | "snow" | null) => (phase === "snow" ? "Snow" : "Rain");

    function choose(i: number) {
        if (!stale) {
            const gap = lastCueAt === null ? null : Date.now() - lastCueAt;
            const r = REACTIONS.pick(days[i], gap, i === lastDay);
            if (r) lastCueAt = Date.now();
            oncue(r);
        }
        lastDay = i;
        pick = i;
    }

    function scrubbed(i: number | null, dot?: { x: number; y: number }) {
        onfeel(i === null ? null : skyMood(hours[i]));
        if (i === null) onlook?.(null);
        else if (dot) onlook?.(dot.x, dot.y);
    }
</script>

{#snippet marks(p: "rain" | "snow" | null, chance: number)}
    <span class={["rp", p === "snow" && "snow"]}>
        {#if chance >= 30}
            <WeatherGlyph name={p === "snow" ? "flake" : "drop"} size={11} />{chance}%
        {/if}
    </span>
{/snippet}

{#if data && current && wind && nextAt && next}
    <Shelf layout="horizon" page="weather" wide {stale} {onnavigate} {onlook}>
        {#snippet backdrop()}
            {#if current.sky}
                <Atmos sky={current.sky} lean={lean(wind.kmh, wind.from)} still={stale} />
            {/if}
        {/snippet}

        {#snippet left()}
            <Widget side="l" layout="horizon" figure={String(Math.round(wind.kmh))} unit="km/h">
                {#snippet lead()}
                    <Halo>
                        <span class="wind"><Icon name="wind" size={23} /></span>
                        <svg
                            class="dir"
                            width="12"
                            height="12"
                            viewBox="0 0 24 24"
                            style:rotate="{wind.from + 180}deg"
                            aria-hidden="true"
                        >
                            <path d="M12 19V5M6.5 10.5 12 5l5.5 5.5" />
                        </svg>
                    </Halo>
                {/snippet}
                {#snippet line()}
                    Wind from the {compass(wind.from)}
                {/snippet}
            </Widget>
        {/snippet}

        {#snippet anchor()}
            <Anchor
                main={String(weather.temp(data.current.temperature_2m))}
                suffix="°{weather.unit === 'fahrenheit' ? 'F' : 'C'}"
            />
        {/snippet}

        {#snippet under()}
            {#if stale}
                <div class="status">
                    <span class="line">{weather.staleText(nowMs)}</span>
                    <Button size="chip" onclick={() => weather.refresh()}>Try again</Button>
                </div>
            {:else}
                <div class="line">{current.label} · feels like {weather.feels}°</div>
            {/if}
        {/snippet}

        {#snippet right()}
            <Widget side="r" layout="horizon" figure={nextAt.main} unit={nextAt.suffix}>
                {#snippet lead()}
                    <Halo
                        sky={next.kind === "sunset"
                            ? undefined
                            : next.phase === "snow"
                              ? "var(--wx-snow)"
                              : "var(--wx-rain)"}
                    >
                        <WeatherGlyph
                            name={next.kind === "sunset" ? (next.rising ? "sunrise" : "sunset") : next.phase}
                            size={26}
                        />
                    </Halo>
                {/snippet}
                {#snippet line()}
                    {#if next.kind === "clears"}
                        {current.sky?.kind === "freezing" ? "Ice" : word(next.phase)} clears
                    {:else if next.kind === "from"}
                        {word(next.phase)} from
                    {:else}
                        {next.rising ? "Sunrise" : "Sunset"}
                    {/if}
                {/snippet}
            </Widget>
        {/snippet}

        {#snippet body()}
            <div class="body" class:dim={stale}>
                <SkyChart
                    {hours}
                    sun={weather.sunEvents}
                    day={pick > 0 ? dayName(days[pick].date, "long") : undefined}
                    unit={weather.unit}
                    clockFormat={settings.clockFormat}
                    {scale}
                    {mode}
                    onscrub={scrubbed}
                />
                <div class="week" role="group" aria-label="7-day forecast" onpointerleave={leaveWeek}>
                    <span
                        class={["hover", hoverGlide && "glide", hovered !== null && hovered !== pick && "show"]}
                        style:--slot={hoverSlot}
                        aria-hidden="true"
                    ></span>
                    <span class="lift" style:--slot={pick} aria-hidden="true"></span>
                    {#each days as d, i (d.date)}
                        <button
                            type="button"
                            class={["d", pick === i && "on"]}
                            aria-pressed={pick === i}
                            aria-label="{dayName(d.date, 'long')}, {wmo(d.code).label}, high {weather.temp(
                                d.high,
                            )}°, low {weather.temp(d.low)}°"
                            onclick={() => choose(i)}
                            onpointerenter={() => enterDay(i)}
                        >
                            <span class="dn">{i === 0 ? "Today" : dayName(d.date, "short")}</span>
                            <WeatherGlyph name={wmo(d.code).glyph} size={24} />
                            <span class="hl"><b>{weather.temp(d.high)}°</b><i>{weather.temp(d.low)}°</i></span>
                            <span class="bar">
                                <span
                                    class="range"
                                    style:left="{pct(d.low, scale.min, scale.max)}%"
                                    style:width="{pct(d.high, scale.min, scale.max) -
                                        pct(d.low, scale.min, scale.max)}%"
                                    style:background="linear-gradient(90deg, {ramp(d.low, scale.min, scale.max, mode)}, {ramp(
                                        d.high,
                                        scale.min,
                                        scale.max,
                                        mode,
                                    )})"
                                ></span>
                                {#if i === 0}
                                    <span
                                        class="dot"
                                        style:left="{Math.min(
                                            100,
                                            Math.max(0, pct(data.current.temperature_2m, scale.min, scale.max)),
                                        )}%"
                                    ></span>
                                {/if}
                            </span>
                            {@render marks(d.phase, d.precip)}
                        </button>
                    {/each}
                </div>
            </div>
        {/snippet}
    </Shelf>
{/if}

<style>
    .wind :global(.icon) {
        stroke-width: 1.8;
    }

    .dir {
        position: absolute;
        right: -2px;
        bottom: 0;
        fill: none;
        stroke: var(--ink-soft);
        stroke-width: 2.4;
        stroke-linecap: round;
        stroke-linejoin: round;
    }

    .line {
        font-size: 13px;
        color: var(--ink-soft);
        white-space: nowrap;
    }

    .status {
        display: flex;
        align-items: center;
        gap: 10px;
    }

    /* The chip overhangs the line so going offline never moves the page. */
    .status :global(.btn) {
        margin-block: -7px;
    }

    .body {
        position: relative;
        margin-top: 20px;
    }

    .body.dim {
        opacity: 0.55;
    }

    .week {
        position: relative;
        margin-top: 12px;
        display: grid;
        grid-template-columns: repeat(7, 1fr);
        gap: 6px;
    }

    .hover,
    .lift {
        position: absolute;
        top: 0;
        bottom: 0;
        left: 0;
        width: calc((100% - 36px) / 7);
        border-radius: 18px;
        corner-shape: superellipse(1.3);
        translate: calc(var(--slot) * (100% + 6px)) 0;
        pointer-events: none;
    }

    .hover {
        display: none;
        background: var(--row-hover);
        opacity: 0;
        transition: opacity 140ms ease;
    }

    .hover.glide {
        transition:
            translate 200ms cubic-bezier(0.23, 1, 0.32, 1),
            opacity 140ms ease;
    }

    .hover.show {
        opacity: 1;
    }

    /* The chosen day carries a whisper of the eyes' colour, tying it to the glass glow below. */
    .lift {
        background: color-mix(in oklab, var(--accent) 7%, color-mix(in oklab, var(--ink) 9%, transparent));
        box-shadow:
            inset 0 1px 0 color-mix(in oklab, var(--accent) 24%, var(--glass-rim)),
            inset 0 0 0 1px color-mix(in oklab, var(--accent) 16%, var(--glass-edge));
        transition: translate 220ms cubic-bezier(0.23, 1, 0.32, 1);
    }

    .d {
        position: relative;
        z-index: 1;
        display: flex;
        flex-direction: column;
        align-items: center;
        gap: 8px;
        padding: 11px 0 10px;
        border-radius: 18px;
        corner-shape: superellipse(1.3);
        cursor: pointer;
        transition: transform 160ms cubic-bezier(0.23, 1, 0.32, 1);
    }

    .d:active {
        transform: scale(0.97);
    }

    @media (hover: hover) and (pointer: fine) {
        .hover {
            display: block;
        }

        .d:hover .dn {
            color: var(--ink);
        }
    }

    .dn {
        font: 500 11.5px/1 var(--font-sans);
        color: var(--ink-muted);
        transition: color 160ms ease;
    }

    .d.on .dn {
        color: var(--ink);
    }

    .hl {
        display: flex;
        align-items: baseline;
        gap: 6px;
        font-family: var(--font-display);
        font-variant-numeric: tabular-nums;
    }

    .hl b {
        font-size: 15px;
        font-weight: 550;
        color: var(--ink);
    }

    .hl i {
        font-style: normal;
        font-size: 12.5px;
        color: var(--ink-muted);
    }

    .bar {
        position: relative;
        width: 72%;
        height: 3.5px;
        border-radius: 3px;
        background: var(--track);
    }

    .range {
        position: absolute;
        top: 0;
        bottom: 0;
        border-radius: 3px;
    }

    .dot {
        position: absolute;
        top: 50%;
        width: 4.5px;
        height: 4.5px;
        translate: -50% -50%;
        border-radius: 999px;
        background: var(--ink);
        box-shadow:
            0 0 0 1.5px color-mix(in oklab, var(--ink) 25%, transparent),
            0 0 6px color-mix(in oklab, var(--ink) 40%, transparent);
    }

    .rp {
        display: inline-flex;
        align-items: center;
        gap: 2px;
        height: 12px;
        font: 600 11px/1 var(--font-sans);
        color: var(--wx-rain);
    }

    .rp.snow {
        color: var(--wx-snow);
    }

    @media (prefers-reduced-motion: reduce) {
        .hover,
        .hover.glide,
        .lift,
        .d,
        .dn {
            transition-duration: 1ms;
        }

        .d:active {
            transform: none;
        }
    }

    :global(:root[data-calm="true"]) .hover,
    :global(:root[data-calm="true"]) .hover.glide,
    :global(:root[data-calm="true"]) .lift,
    :global(:root[data-calm="true"]) .d,
    :global(:root[data-calm="true"]) .dn {
        transition-duration: 1ms;
    }

    :global(:root[data-calm="true"]) .d:active {
        transform: none;
    }
</style>
