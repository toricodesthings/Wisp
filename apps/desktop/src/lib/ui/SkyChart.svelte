<script lang="ts">
    import { tick } from "svelte";
    import { H, HZ, W, chartGeometry, ramp, type Mode } from "../modules/sky.ts";
    import {
        hourLabel,
        precipWord,
        summary,
        toUnit,
        wmo,
        type Hour,
        type SunEvent,
        type TempUnit,
    } from "../modules/weather.ts";
    import type { ClockFormat } from "../time.ts";
    import WeatherGlyph from "./WeatherGlyph.svelte";

    type Props = {
        hours: Hour[];
        sun: SunEvent[];
        day?: string;
        unit: TempUnit;
        clockFormat?: ClockFormat;
        scale: { min: number; max: number };
        mode: Mode;
        onscrub?: (i: number | null, dot?: { x: number; y: number }) => void;
    };
    let { hours, sun, day, unit, clockFormat, scale, mode, onscrub }: Props = $props();

    const uid = $props.id();
    const g = $derived(chartGeometry(hours, sun));
    let scrub = $state<number | null>(null);

    const deg = (c: number) => `${Math.round(toUnit(c, unit))}°`;
    const hourText = (i: number) => (i === 0 && !day ? "Now" : hourLabel(hours[i].time, undefined, clockFormat));
    const say = (i: number) => {
        const h = hours[i];
        return wmo(h.code).label + (h.precip >= 30 ? ` · ${h.precip}% ${precipWord(h.code)}` : "");
    };

    const holes = $derived([
        ...(day ? [] : [{ x: g.x(0), y: g.y(hours[0].temp), r: 8 }]),
        ...(scrub === null ? [] : [{ x: g.x(scrub), y: g.y(hours[scrub].temp), r: 7.5 }]),
    ]);
    const label = $derived(summary(hours, (c) => Math.round(toUnit(c, unit)), undefined, clockFormat));
    const spoken = $derived(scrub === null ? "" : `${hourText(scrub)}, ${deg(hours[scrub].temp)}, ${say(scrub)}`);
    const wet = $derived(g.peak?.phase === "snow" ? "--wx-snow" : "--wx-rain");

    function set(i: number | null, dot?: { x: number; y: number }) {
        scrub = i;
        onscrub?.(i, dot);
    }

    function onpointermove(e: PointerEvent & { currentTarget: SVGSVGElement }) {
        const rect = e.currentTarget.getBoundingClientRect();
        const vx = ((e.clientX - rect.left) / rect.width) * W;
        const step = (g.x(hours.length - 1) - g.x(0)) / (hours.length - 1);
        const i = Math.min(hours.length - 1, Math.max(0, Math.round((vx - g.x(0)) / step)));
        if (i !== scrub) set(i);
    }

    function onkeydown(e: KeyboardEvent & { currentTarget: SVGSVGElement }) {
        const last = hours.length - 1;
        let i: number | null;
        if (e.key === "ArrowRight") i = Math.min(last, (scrub ?? -1) + 1);
        else if (e.key === "ArrowLeft") i = Math.max(0, (scrub ?? hours.length) - 1);
        else if (e.key === "Home") i = 0;
        else if (e.key === "End") i = last;
        else if (e.key === "Escape" && scrub !== null) i = null;
        else return;
        e.preventDefault();
        e.stopPropagation();
        if (i === null) return set(null);
        const rect = e.currentTarget.getBoundingClientRect();
        set(i, {
            x: rect.left + (g.x(i) / W) * rect.width,
            y: rect.top + (g.y(hours[i].temp) / H) * rect.height,
        });
    }

    // A sun mark steps aside only when its measured box actually meets the readout or day label.
    function declutter(svg: SVGSVGElement) {
        const active = scrub !== null && hours.length > 0;
        const picked = day ?? "";
        void tick().then(() => {
            const marks = [...svg.querySelectorAll<SVGGElement>(".sunmark")];
            for (const m of marks) m.style.display = "";
            const blockers = [
                active ? svg.querySelector<SVGTextElement>(".readout")?.getBBox() : undefined,
                picked ? svg.querySelector<SVGTextElement>(".daylabel")?.getBBox() : undefined,
            ].filter((b): b is DOMRect => Boolean(b));
            if (blockers.length === 0) return;
            for (const m of marks) {
                const b = m.getBBox();
                if (blockers.some((a) => b.x < a.x + a.width + 28 && b.x + b.width + 28 > a.x)) {
                    m.style.display = "none";
                }
            }
        });
    }

    const calm = () =>
        document.documentElement.dataset.calm === "true" ||
        window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    function onDayChange(run: (el: SVGGElement) => Animation) {
        let lastStart: string | null = null;
        return (el: SVGGElement) => {
            const start = hours[0]?.time ?? null;
            const changed = lastStart !== null && lastStart !== start;
            lastStart = start;
            if (!changed || calm()) return;
            const anim = run(el);
            return () => anim.cancel();
        };
    }

    const sweep = onDayChange((el) =>
        el.animate([{ clipPath: "inset(0 100% 0 0)" }, { clipPath: "inset(0 0 0 0)" }], {
            duration: 240,
            easing: "cubic-bezier(0.23, 1, 0.32, 1)",
        }),
    );

    const fade = onDayChange((el) =>
        el.animate([{ opacity: 0 }, { opacity: 1 }], {
            duration: 180,
            easing: "cubic-bezier(0.23, 1, 0.32, 1)",
        }),
    );
</script>

<div class="chart">
    <!-- svelte-ignore a11y_no_noninteractive_tabindex, a11y_no_noninteractive_element_interactions -->
    <svg
        class={["sky", scrub !== null && "scrubbing"]}
        viewBox="0 0 {W} {H}"
        role="img"
        aria-label={label}
        tabindex="0"
        {onpointermove}
        onpointerleave={() => scrub !== null && set(null)}
        onblur={() => scrub !== null && set(null)}
        {onkeydown}
        {@attach declutter}
    >
        <defs>
            <linearGradient id="{uid}-band" x1="0" x2="1">
                {#each g.band as b, i (i)}
                    <stop offset={b.offset} stop-color={b.night ? "var(--sky-night)" : "var(--sky-day)"} />
                {/each}
            </linearGradient>
            <radialGradient id="{uid}-glow">
                <stop offset="0" stop-color="var(--sky-dusk)" stop-opacity={mode === "day" ? 0.28 : 0.3} />
                <stop offset=".55" stop-color="var(--sky-dusk)" stop-opacity={mode === "day" ? 0.084 : 0.09} />
                <stop offset="1" stop-color="var(--sky-dusk)" stop-opacity="0" />
            </radialGradient>
            <linearGradient id="{uid}-hzg" gradientUnits="userSpaceOnUse" x1="0" x2="0" y1={HZ - 30} y2={HZ - 2}>
                <stop offset="0" stop-color="white" />
                <stop offset="1" stop-color="white" stop-opacity="0" />
            </linearGradient>
            <mask id="{uid}-hz" maskUnits="userSpaceOnUse" x="0" y="0" width={W} height={H}>
                <rect width={W} height={H} fill="url(#{uid}-hzg)" />
            </mask>
            <linearGradient id="{uid}-edgeg">
                <stop offset="0" stop-color="white" stop-opacity="0" />
                <stop offset=".04" stop-color="white" />
                <stop offset=".96" stop-color="white" />
                <stop offset="1" stop-color="white" stop-opacity="0" />
            </linearGradient>
            <mask id="{uid}-edge" maskUnits="userSpaceOnUse" x="0" y="0" width={W} height={H}>
                <rect width={W} height={H} fill="url(#{uid}-edgeg)" />
            </mask>
            <mask id="{uid}-cut" maskUnits="userSpaceOnUse" x="0" y="0" width={W} height={H}>
                <rect width={W} height={H} fill="white" />
                {#each holes as h, i (i)}
                    <circle cx={h.x} cy={h.y} r={h.r} />
                {/each}
            </mask>
            <linearGradient id="{uid}-area" gradientUnits="userSpaceOnUse" x1="0" x2="0" y1="54" y2={HZ - 4}>
                <stop offset="0" stop-color="var(--ink)" stop-opacity=".13" />
                <stop offset="1" stop-color="var(--ink)" stop-opacity="0" />
            </linearGradient>
            <linearGradient id="{uid}-veil" gradientUnits="userSpaceOnUse" x1="0" x2="0" y1={HZ - 26} y2={HZ}>
                <stop offset="0" stop-color="var({wet})" stop-opacity=".5" />
                <stop offset="1" stop-color="var({wet})" stop-opacity=".08" />
            </linearGradient>
            <linearGradient id="{uid}-warm" gradientUnits="userSpaceOnUse" x1="0" x2="0" y1={g.y(g.hi)} y2={g.y(g.lo)}>
                <stop offset="0" stop-color={ramp(g.hi, scale.min, scale.max, mode)} />
                <stop offset=".5" stop-color={ramp((g.hi + g.lo) / 2, scale.min, scale.max, mode)} />
                <stop offset="1" stop-color={ramp(g.lo, scale.min, scale.max, mode)} />
            </linearGradient>
            <filter id="{uid}-soft" x="-5%" y="-30%" width="110%" height="160%">
                <feGaussianBlur stdDeviation="3" />
            </filter>
            <filter id="{uid}-bloom" x="-50%" y="-50%" width="200%" height="200%">
                <feGaussianBlur stdDeviation="3.5" />
            </filter>
        </defs>

        <rect width={W} height={H} fill="url(#{uid}-band)" />
        <g mask="url(#{uid}-hz)">
            {#each g.glows as cx, i (i)}
                <ellipse {cx} cy={HZ - 4} rx="96" ry="74" fill="url(#{uid}-glow)" />
            {/each}
        </g>
        {#if mode === "dark"}
            {#each g.stars as s, i (i)}
                <circle cx={s.x} cy={s.y} r={s.r} fill="var(--ink)" opacity=".45" />
            {/each}
        {/if}
        <g {@attach sweep}>
            <rect width={W} height={H} fill="transparent" pointer-events="none" />
            {#if g.peak}
                <path d={g.veil} fill="url(#{uid}-veil)" />
                <g transform="translate({g.peak.x - 5} {g.peak.y - 10})">
                    <WeatherGlyph name={g.peak.phase === "snow" ? "flake" : "drop"} size={12} />
                </g>
                <text class={["rainpct", g.peak.phase === "snow" && "snow"]} x={g.peak.x + 9} y={g.peak.y}>
                    {g.peak.pct}%
                </text>
            {/if}
            <path d={g.area} fill="url(#{uid}-area)" mask="url(#{uid}-edge)" />
            <g mask="url(#{uid}-cut)">
                <path
                    d={g.line}
                    fill="none"
                    stroke="url(#{uid}-warm)"
                    stroke-width="7"
                    opacity=".28"
                    filter="url(#{uid}-soft)"
                />
                <path d={g.line} fill="none" stroke="url(#{uid}-warm)" stroke-width="2.4" stroke-linecap="round" />
            </g>
        </g>
        {#if day}
            <text class="mark daylabel" x="18" y="22">{day}</text>
        {:else}
            {@const cx = g.x(0)}
            {@const cy = g.y(hours[0].temp)}
            <circle {cx} {cy} r="13" fill="var(--accent)" opacity=".32" filter="url(#{uid}-bloom)" />
            <circle {cx} {cy} r="5.2" fill="var(--accent)" />
            <circle {cx} {cy} r="2.4" fill="var(--glass-fallback)" />
        {/if}
        {#each g.sunMarks as m (m.kind + m.x)}
            <g class="sunmark">
                <g transform="translate({m.x - 9} 8)"><WeatherGlyph name={m.kind} size={18} /></g>
                <text
                    class="mark"
                    x={m.side === "left" ? m.x - 13 : m.x + 13}
                    y="22"
                    text-anchor={m.side === "left" ? "end" : "start"}>{m.label}</text
                >
            </g>
        {/each}
        <g class="temps" {@attach fade}>
            {#each g.labels as l (l.i)}
                <text x={l.x} y={l.y} text-anchor="middle" font-size="15" font-weight="450">{deg(l.temp)}</text>
            {/each}
        </g>
        {#each g.labels as l (l.i)}
            <text
                class="lbl"
                x={l.x}
                y={H - 11}
                text-anchor="middle"
                style:fill={l.i === 0 && !day ? "var(--ink)" : undefined}
            >
                {hourText(l.i)}
            </text>
        {/each}
        {#if scrub !== null}
            {@const sx = g.x(scrub)}
            {@const sy = g.y(hours[scrub].temp)}
            <text class="readout" x={W - 20} y="22" text-anchor="end" font-size="14" font-weight="500">
                {hourText(scrub)} · {deg(hours[scrub].temp)}<tspan class="mark" dx="8">{say(scrub)}</tspan>
            </text>
            <line
                x1={sx}
                x2={sx}
                y1="36"
                y2={HZ}
                stroke="var(--ink)"
                stroke-opacity=".45"
                stroke-dasharray="2 4"
                mask="url(#{uid}-cut)"
            />
            <circle cx={sx} cy={sy} r="4.5" fill="var(--ink)" />
        {/if}
    </svg>
    <div class="sr-only" aria-live="polite">{spoken}</div>
</div>

<style>
    .chart {
        position: relative;
    }

    .sky {
        display: block;
        width: 100%;
        height: 170px;
        border-radius: 22px;
        corner-shape: superellipse(1.3);
        box-shadow: inset 0 1px 0 var(--sky-rim);
        overflow: hidden;
    }

    .sky text {
        font-family: var(--font-display);
        fill: var(--ink);
    }

    .sky .lbl {
        font: 500 11.5px var(--font-sans);
        fill: var(--ink-muted);
    }

    .sky .mark {
        font: 500 11px var(--font-sans);
        fill: var(--ink-soft);
    }

    .sky .rainpct {
        font: 600 11px var(--font-sans);
        fill: var(--wx-rain);
    }

    .sky .rainpct.snow {
        fill: var(--wx-snow);
    }

    .sky .temps {
        transition: opacity 160ms ease-out;
    }

    .sky.scrubbing .temps {
        opacity: 0.28;
    }

    @media (prefers-reduced-motion: reduce) {
        .sky .temps {
            transition-duration: 1ms;
        }
    }

    :global(:root[data-calm="true"]) .sky .temps {
        transition-duration: 1ms;
    }
</style>
