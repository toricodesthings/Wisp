<script lang="ts">
    import Pressable from "../ui/primitives/Pressable.svelte";
    import { MediaQuery } from "svelte/reactivity";
    import Shelf, { type Page } from "../island/Shelf.svelte";
    import { REACTIONS, skyMood, type Reaction } from "../mascot/mood.ts";
    import type { EmotionName } from "../mascot/rig.ts";
    import { H, pct, ramp } from "../modules/sky.ts";
    import { weather } from "../modules/weather.svelte.ts";
    import { compass, lean, wmo } from "../modules/weather.ts";
    import { settings } from "../settings.svelte.ts";
    import { now } from "../tick.svelte.ts";
    import { formatter, parts } from "../time.ts";
    import Anchor from "../ui/Anchor.svelte";
    import Atmos from "../ui/Atmos.svelte";
    import Halo from "../ui/Halo.svelte";
    import Icon from "../ui/Icon.svelte";
    import Button from "../ui/primitives/Button.svelte";
    import { Glide } from "../ui/primitives/glide.svelte.ts";
    import { HoverPlate } from "../ui/primitives/hover.svelte.ts";
    import Mark from "../ui/primitives/Mark.svelte";
    import Skeleton from "../ui/primitives/Skeleton.svelte";
    import Plate from "../ui/primitives/Plate.svelte";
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
    const weekHover = new HoverPlate();
    const weekGlide = new Glide<string>(
        () => "weather-week",
        () => String(pick),
    );
    const hours = $derived(weather.hours(clock, pick));
    let lastDay: number | null = null;
    let lastCueAt: number | null = null;

    const dayName = (iso: string, weekday: "short" | "long") => formatter(undefined, { weekday }).format(new Date(iso));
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
    <span class="rp">
        {#if chance >= 30}
            <WeatherGlyph name={p === "snow" ? "flake" : "drop"} size={13} />{chance}%
        {/if}
    </span>
{/snippet}

{#if weather.pending}
    <Shelf layout="horizon" page="weather" wide {onnavigate} {onlook}>
        {#snippet left()}
            <Widget side="l" layout="horizon" pending />
        {/snippet}
        {#snippet anchor()}
            <Anchor main="" suffix="°{weather.unit === 'fahrenheit' ? 'F' : 'C'}" pending />
        {/snippet}
        {#snippet under()}
            <div class="line"><Skeleton w="14em" /></div>
        {/snippet}
        {#snippet right()}
            <Widget side="r" layout="horizon" pending />
        {/snippet}
        {#snippet body()}
            <div class="body" role="status" aria-label="Loading weather">
                <Skeleton w="100%" h={H} r="var(--r-card)" />
                <div class="week">
                    {#each { length: 7 } as _, i (i)}
                        <div class="d">
                            <span class="dn"><Skeleton w="3ch" /></span>
                            <Skeleton w={24} h={24} r={999} />
                            <span class="hl"><Skeleton w="5ch" /></span>
                            <span class="bar"></span>
                            <span class="rp"></span>
                        </div>
                    {/each}
                </div>
            </div>
        {/snippet}
    </Shelf>
{:else if data && current && wind && nextAt && next}
    <Shelf layout="horizon" page="weather" wide {stale} {onnavigate} {onlook}>
        {#snippet backdrop()}
            {#if current.sky}
                <Atmos sky={current.sky} lean={lean(wind.kmh, wind.from)} still={stale} />
            {/if}
        {/snippet}

        {#snippet left()}
            <Widget side="l" layout="horizon" figure={String(Math.round(wind.speed))} unit={wind.unit}>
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
                        sky={
                            next.kind === "sunset"
                                ? undefined
                                : next.phase === "snow"
                                  ? "var(--wx-snow)"
                                  : "var(--wx-rain)"
                        }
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
            <div class={["body", stale && "dim"]}>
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
                <div
                    class="week"
                    role="group"
                    aria-label="7-day forecast"
                    onpointerleave={weekHover.leave}
                    {@attach weekGlide.attach}
                >
                    <Plate hover={weekHover} />
                    <Mark glide={weekGlide} />
                    {#each days as d, i (d.date)}
                        <Pressable
                            class={["d", pick === i && "on"]}
                            aria-pressed={pick === i}
                            aria-label="{dayName(d.date, 'long')}, {wmo(d.code).label}, high {weather.temp(
                                d.high,
                            )}°, low {weather.temp(d.low)}°"
                            onclick={() => choose(i)}
                            onpointerenter={weekHover.enter}
                            {@attach weekGlide.track(String(i))}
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
                                    style:background="linear-gradient(90deg, {ramp(
                                        d.low,
                                        scale.min,
                                        scale.max,
                                        mode,
                                    )}, {ramp(d.high, scale.min, scale.max, mode)})"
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
                        </Pressable>
                    {/each}
                </div>
            </div>
        {/snippet}
    </Shelf>
{/if}

<style>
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
        font-size: var(--t-xs);
        font-variant-numeric: tabular-nums;
        color: var(--ink-soft);
        white-space: nowrap;
    }

    .status {
        display: flex;
        align-items: center;
        gap: 8px;
    }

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
        gap: 8px;
        --mark-inset: 0px;
        --mark-radius: var(--r-card);
        --mark-corner: superellipse(1.3);
    }

    .d,
    :global(.pressable.d) {
        position: relative;
        z-index: 1;
        display: flex;
        flex-direction: column;
        align-items: center;
        gap: 8px;
        padding: 12px 0;
        border-radius: var(--r-card);
        corner-shape: superellipse(1.3);
        cursor: pointer;
    }

    @media (hover: hover) and (pointer: fine) {
        .d:hover .dn,
        :global(.d:hover) .dn {
            color: var(--ink);
        }
    }

    .dn {
        font: 500 var(--t-xs)/1 var(--font-sans);
        color: var(--ink-muted);
        transition: color 160ms var(--ease-fold);
    }

    :global(.d.on) .dn {
        color: var(--ink);
    }

    .hl {
        display: flex;
        align-items: baseline;
        gap: 4px;
        font-family: var(--font-display);
        font-variant-numeric: tabular-nums;
    }

    .hl b {
        font-size: var(--t-sm);
        font-weight: 550;
        color: var(--ink);
    }

    .hl i {
        font-style: normal;
        font-family: var(--font-sans);
        font-size: var(--t-xs);
        color: var(--ink-muted);
    }

    .bar {
        position: relative;
        width: 72%;
        height: 3.5px;
        border-radius: 999px;
        background: var(--track);
    }

    .range {
        position: absolute;
        top: 0;
        bottom: 0;
        border-radius: 999px;
    }

    .dot {
        position: absolute;
        top: 50%;
        width: 4.5px;
        height: 4.5px;
        translate: -50% -50%;
        border-radius: 999px;
        background: var(--ink);
        box-shadow: 0 0 0 1.5px color-mix(in oklab, var(--ink) 25%, transparent);
    }

    .rp {
        display: inline-flex;
        align-items: center;
        gap: 4px;
        height: 14px;
        font: 600 var(--t-xs)/1 var(--font-sans);
        font-variant-numeric: tabular-nums;
        color: var(--ink-soft);
    }

    @media (prefers-reduced-motion: reduce) {
        .dn {
            transition: var(--still);
        }
    }

    :global(:root[data-calm="true"]) .dn {
        transition: var(--still);
    }
</style>
