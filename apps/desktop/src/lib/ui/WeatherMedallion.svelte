<script lang="ts">
    import { DIAL_CX, DIAL_CY, DIAL_SIZE, weatherRingGeometry, weatherWash } from "../modules/home.ts";
    import { ramp, type Mode } from "../modules/sky.ts";
    import type { Glyph } from "../modules/weather.ts";
    import DialHalo from "./DialHalo.svelte";
    import GlowFilters from "./GlowFilters.svelte";
    import WeatherGlyph from "./WeatherGlyph.svelte";

    type Props = {
        temp: number;
        lo: number;
        hi: number;
        scaleMin: number;
        scaleMax: number;
        glyph: Glyph;
        mode: Mode;
    };
    let { temp, lo, hi, scaleMin, scaleMax, glyph, mode }: Props = $props();

    const uid = $props.id();
    const isDay = $derived(mode === "day");
    const wash = $derived(weatherWash(glyph));
    const g = $derived(weatherRingGeometry(temp, lo, hi));
    const loCol = $derived(ramp(lo, scaleMin, scaleMax, mode));
    const hiCol = $derived(ramp(hi, scaleMin, scaleMax, mode));
    const nowCol = $derived(ramp(temp, scaleMin, scaleMax, mode));
</script>

<DialHalo color={wash} pct="32%" dayPct="22%" size={DIAL_SIZE}>
    <svg class="dial-svg" width={DIAL_SIZE} height={DIAL_SIZE} viewBox="0 0 {DIAL_SIZE} {DIAL_SIZE}" aria-hidden="true">
        <defs>
            <GlowFilters {uid} />
            <radialGradient id="{uid}-lens" cx="0.5" cy="0.35" r="0.7">
                <stop offset="0" stop-color={wash} stop-opacity={isDay ? 0.22 : 0.28} />
                <stop offset="1" stop-color={wash} stop-opacity={isDay ? 0.04 : 0.06} />
            </radialGradient>
            <linearGradient id="{uid}-arc" x1="0" x2="1" y1="1" y2="0">
                <stop offset="0" stop-color={loCol} />
                <stop offset="1" stop-color={hiCol} />
            </linearGradient>
        </defs>
        <circle cx={DIAL_CX} cy={DIAL_CY} r="23" fill="url(#{uid}-lens)" />
        <circle
            cx={DIAL_CX}
            cy={DIAL_CY}
            r="23"
            fill="none"
            stroke="var(--glass-rim)"
            stroke-opacity={isDay ? 0.6 : 0.34}
            stroke-width="1"
        />
        <path d={g.trackArc} fill="none" stroke="var(--track)" stroke-width="2.8" stroke-linecap="round" />
        <path
            d={g.trackArc}
            fill="none"
            stroke="url(#{uid}-arc)"
            stroke-width="3"
            stroke-linecap="round"
            opacity="0.9"
        />
        <circle cx={g.nowPoint[0]} cy={g.nowPoint[1]} r="8.6" fill={nowCol} opacity="0.34" filter="url(#{uid}-bloom)" />
        <circle cx={g.nowPoint[0]} cy={g.nowPoint[1]} r="3.6" fill={nowCol} />
        <circle cx={g.nowPoint[0]} cy={g.nowPoint[1]} r="1.6" fill="var(--accent-ink)" />
    </svg>
    <span class="glyph">
        <WeatherGlyph name={glyph} size={28} />
    </span>
</DialHalo>

<style>
    .dial-svg {
        position: relative;
        z-index: 1;
        overflow: visible;
    }

    .glyph {
        position: relative;
        z-index: 2;
        pointer-events: none;
    }
</style>
