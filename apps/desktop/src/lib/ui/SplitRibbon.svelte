<script lang="ts">
    import {
        RIBBON_Y,
        TRACK_H,
        TRACK_X0,
        TRACK_X1,
        W,
        splitRibbonGeometry,
        type RibbonSegment,
    } from "../modules/clock.ts";
    import { clockText } from "../time.ts";
    import GlowFilters from "./GlowFilters.svelte";

    type Props = {
        lapsChronoMs: number[];
        liveMs: number;
        bestMs: number | null;
        isDay: boolean;
        onscrub?: (segment: RibbonSegment | null) => void;
    };
    let { lapsChronoMs, liveMs, bestMs, isDay, onscrub }: Props = $props();

    const uid = $props.id();
    const g = $derived(splitRibbonGeometry(lapsChronoMs, liveMs, bestMs));
    const hasLaps = $derived(g.segments.length > 0);
    let scrubIdx = $state<number | null>(null);

    function pick(idx: number | null) {
        scrubIdx = idx;
        onscrub?.(idx !== null ? (g.segments[idx] ?? null) : null);
    }

    function onkeydown(e: KeyboardEvent) {
        if (!hasLaps) return;
        const last = g.segments.length - 1;
        let nextIdx: number | null;
        if (e.key === "ArrowRight") nextIdx = Math.min(last, (scrubIdx ?? -1) + 1);
        else if (e.key === "ArrowLeft") nextIdx = Math.max(0, (scrubIdx ?? g.segments.length) - 1);
        else if (e.key === "Home") nextIdx = 0;
        else if (e.key === "End") nextIdx = last;
        else if (e.key === "Escape" && scrubIdx !== null) nextIdx = null;
        else return;
        e.preventDefault();
        e.stopPropagation();
        pick(nextIdx);
    }

    const a11y = $derived.by(() => {
        const lap = g.segments[scrubIdx ?? g.segments.length - 1];
        if (!lap) return { role: "img", "aria-label": "Stopwatch progress" } as const;
        const time = clockText(lap.ms, { centis: true });
        return {
            role: "slider",
            tabindex: 0,
            "aria-label": "Stopwatch lap splits",
            "aria-valuemin": g.segments[0].lapNumber,
            "aria-valuemax": g.segments[g.segments.length - 1].lapNumber,
            "aria-valuenow": lap.lapNumber,
            "aria-valuetext": `Lap ${lap.lapNumber}, ${time.main}${time.centis}${lap.best ? ", best" : ""}`,
        } as const;
    });
</script>

<svg
    class="ribbon"
    viewBox="0 0 {W} {TRACK_H}"
    width={W}
    height={TRACK_H}
    {...a11y}
    onpointerleave={() => scrubIdx !== null && pick(null)}
    onblur={() => scrubIdx !== null && pick(null)}
    {onkeydown}
>
    <defs>
        <GlowFilters {uid} />
        <linearGradient id="{uid}-rail" gradientUnits="userSpaceOnUse" x1={TRACK_X0} x2={TRACK_X1}>
            <stop offset="0" stop-color="var(--ink)" stop-opacity={hasLaps ? 0.12 : 0.14} />
            <stop offset={hasLaps ? 0.85 : 0.82} stop-color="var(--ink)" stop-opacity="0.1" />
            <stop offset="1" stop-color="var(--ink)" stop-opacity="0" />
        </linearGradient>
        <linearGradient id="{uid}-live" gradientUnits="userSpaceOnUse" x1={g.liveX0} x2={g.liveX1}>
            <stop
                offset="0"
                stop-color="var(--accent)"
                stop-opacity={hasLaps ? (isDay ? 0.55 : 0.52) : isDay ? 0.45 : 0.42}
            />
            <stop offset="1" stop-color="var(--accent)" />
        </linearGradient>
    </defs>

    <line
        x1={TRACK_X0}
        x2={TRACK_X1}
        y1={RIBBON_Y}
        y2={RIBBON_Y}
        stroke="url(#{uid}-rail)"
        stroke-width={hasLaps ? 2 : 4}
        stroke-linecap="round"
    />

    {#each g.segments as seg, i (seg.lapNumber)}
        {const focused = $derived(scrubIdx === i)}
        {const fade = $derived(g.overflowed && i === 0 ? 0.55 : 1)}
        <g class="seg-hit" role="presentation" onpointerenter={() => pick(i)}>
            <rect x={seg.x0} y={RIBBON_Y - 14} width={Math.max(10, seg.x1 - seg.x0)} height="28" fill="transparent" />
            <rect
                x={seg.x0}
                y={RIBBON_Y - 3}
                width={Math.max(2, seg.x1 - seg.x0)}
                height="6"
                rx="3"
                fill={seg.best || focused ? "var(--accent)" : "var(--ink)"}
                opacity={(focused ? 0.95 : seg.best ? (isDay ? 0.78 : 0.75) : isDay ? 0.18 : 0.22) * fade}
            />
            {#if seg.best}
                <circle cx={seg.midX} cy={RIBBON_Y - 12} r="2.2" fill="var(--accent)" opacity={fade} />
            {/if}
        </g>
    {/each}

    <line
        x1={g.liveX0}
        x2={g.liveX1}
        y1={RIBBON_Y}
        y2={RIBBON_Y}
        stroke="url(#{uid}-live)"
        stroke-width="10"
        opacity={hasLaps ? 0.28 : 0.26}
        filter="url(#{uid}-soft)"
    />
    <line
        x1={g.liveX0}
        x2={g.liveX1}
        y1={RIBBON_Y}
        y2={RIBBON_Y}
        stroke="url(#{uid}-live)"
        stroke-width="5"
        stroke-linecap="round"
    />

    <circle cx={g.tipX} cy={RIBBON_Y} r="15.6" fill="var(--accent)" opacity="0.34" filter="url(#{uid}-bloom)" />
    <circle cx={g.tipX} cy={RIBBON_Y} r="6" fill="var(--accent)" />
    <circle cx={g.tipX} cy={RIBBON_Y} r="2.76" fill="var(--accent-ink)" />
</svg>

<style>
    .ribbon {
        display: block;
        overflow: visible;
    }

    .seg-hit {
        cursor: pointer;
    }
</style>
