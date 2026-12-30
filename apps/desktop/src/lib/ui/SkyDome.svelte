<script lang="ts">
    import { HZ, STAGE_H, W, X_RISE, X_SET, skyDomeGeometry } from "../modules/clock.ts";
    import GlowFilters from "./GlowFilters.svelte";
    import WeatherGlyph from "./WeatherGlyph.svelte";

    type Props = {
        hours: number;
        riseH: number | null;
        setH: number | null;
        riseLabel?: string;
        setLabel?: string;
        isDay: boolean;
    };
    let { hours, riseH, setH, riseLabel = "", setLabel = "", isDay }: Props = $props();

    const uid = $props.id();
    const noloc = $derived(riseH === null || setH === null);
    const g = $derived(!noloc ? skyDomeGeometry(hours, riseH!, setH!) : null);
    const night = $derived(g?.night ?? false);
    const vaultColor = $derived(night ? "var(--lunar)" : "var(--sky-calm)");
    const vaultOp = $derived(night ? 0.11 : isDay ? 0.14 : 0.13);

    const NIGHT_STARS: [number, number][] = [
        [76, 42],
        [112, 14],
        [194, 28],
        [244, 8],
        [446, 10],
        [496, 28],
        [580, 16],
        [616, 44],
        [64, 94],
        [624, 92],
    ];
    const DAY_STARS: [number, number][] = [
        [72, 38],
        [104, 68],
        [586, 38],
        [620, 70],
    ];
    const stars = $derived(!isDay && !noloc ? (night ? NIGHT_STARS : DAY_STARS) : []);
</script>

<svg class="dome" viewBox="0 0 {W} {STAGE_H}" width={W} height={STAGE_H} aria-hidden="true">
    <defs>
        <GlowFilters {uid} softBlur={3.5} wideSoft={false} />
        <linearGradient id="{uid}-hz" gradientUnits="userSpaceOnUse" x1="28" x2={W - 28}>
            <stop offset="0" stop-color="var(--ink)" stop-opacity="0" />
            <stop offset="0.14" stop-color="var(--ink)" stop-opacity="0.18" />
            <stop offset="0.86" stop-color="var(--ink)" stop-opacity="0.18" />
            <stop offset="1" stop-color="var(--ink)" stop-opacity="0" />
        </linearGradient>
        <radialGradient id="{uid}-vault" cx="0.5" cy="1" r="0.72">
            <stop offset="0" stop-color={vaultColor} stop-opacity={vaultOp} />
            <stop offset="1" stop-color={vaultColor} stop-opacity="0" />
        </radialGradient>
        <radialGradient id="{uid}-dusk">
            <stop offset="0" stop-color="var(--sky-dusk)" stop-opacity="0.28" />
            <stop offset="0.6" stop-color="var(--sky-dusk)" stop-opacity="0.07" />
            <stop offset="1" stop-color="var(--sky-dusk)" stop-opacity="0" />
        </radialGradient>
        {#if noloc}
            <clipPath id="{uid}-above-hz"><rect width={W} height={HZ} /></clipPath>
        {:else if g}
            <linearGradient id="{uid}-sunline" gradientUnits="userSpaceOnUse" x1={X_RISE} x2={g.now[0]}>
                <stop offset="0" stop-color="var(--wx-sun-low)" stop-opacity={isDay ? 0.58 : 0.48} />
                <stop offset="1" stop-color="var(--wx-sun-top)" />
            </linearGradient>
        {/if}
    </defs>

    {#if noloc}
        <ellipse cx={W / 2} cy={HZ} rx="250" ry="86" fill="url(#{uid}-vault)" clip-path="url(#{uid}-above-hz)" />
        <line x1="28" x2={W - 28} y1={HZ} y2={HZ} stroke="url(#{uid}-hz)" />
    {:else if g}
        <path d="{g.dayPath} Z" fill="url(#{uid}-vault)" />
        <ellipse cx={X_RISE} cy={HZ} rx="68" ry="30" fill="url(#{uid}-dusk)" opacity={night ? 0.35 : 1} />
        <ellipse cx={X_SET} cy={HZ} rx="68" ry="30" fill="url(#{uid}-dusk)" opacity={night ? 0.35 : 1} />

        {#each stars as [sx, sy], i (i)}
            <circle cx={sx} cy={sy} r={0.85 + (i % 3) * 0.3} fill="var(--ink)" opacity={night ? 0.55 : 0.3} />
        {/each}

        <line x1="28" x2={W - 28} y1={HZ} y2={HZ} stroke="url(#{uid}-hz)" />
        {#each [g.nightLeft, g.nightRight] as d (d)}
            <path
                {d}
                fill="none"
                stroke="var(--ink-muted)"
                stroke-opacity={isDay ? 0.45 : 0.55}
                stroke-width="1.6"
                stroke-dasharray="1.5 5.5"
                stroke-linecap="round"
            />
        {/each}
        {#each g.midnightEnds as [mx, my], i (i)}
            <circle cx={mx} cy={my} r="1.8" fill="var(--ink-muted)" opacity="0.55" />
        {/each}

        <path
            d={g.dayPath}
            fill="none"
            stroke="var(--track)"
            stroke-width="2"
            stroke-dasharray="1.5 6"
            stroke-linecap="round"
        />

        {#if night}
            {#each g.litPaths as d, i (i)}
                <path {d} fill="none" stroke="var(--lunar)" stroke-width="8" opacity="0.26" filter="url(#{uid}-soft)" />
                <path {d} fill="none" stroke="var(--lunar)" stroke-width="2.5" stroke-linecap="round" />
            {/each}
        {:else}
            <path
                d={g.litPaths[0]}
                fill="none"
                stroke="url(#{uid}-sunline)"
                stroke-width="8"
                opacity={isDay ? 0.28 : 0.32}
                filter="url(#{uid}-soft)"
            />
            <path
                d={g.litPaths[0]}
                fill="none"
                stroke="url(#{uid}-sunline)"
                stroke-width="2.6"
                stroke-linecap="round"
            />
        {/if}

        {#each g.hourDots as dot (dot.h)}
            <circle
                cx={dot.x}
                cy={dot.y}
                r={dot.r}
                fill="var(--ink-soft)"
                opacity={night ? 0.32 : dot.lived ? 0.85 : 0.42}
            />
        {/each}

        <circle cx={X_RISE} cy={HZ} r="3" fill={night ? "var(--ink-muted)" : "var(--wx-sun-low)"} />
        <circle cx={X_SET} cy={HZ} r="3" fill={night ? "var(--lunar)" : "var(--sky-dusk)"} />

        <circle
            cx={g.now[0]}
            cy={g.now[1]}
            r={night ? 14.5 : 15.08}
            fill={night ? "var(--lunar)" : "var(--accent)"}
            opacity={night ? 0.32 : 0.34}
            filter="url(#{uid}-bloom)"
        />
        <circle cx={g.now[0]} cy={g.now[1]} r="5.8" fill={night ? "var(--lunar)" : "var(--accent)"} />
        <circle cx={g.now[0]} cy={g.now[1]} r="2.67" fill="var(--accent-ink)" />

        <g transform="translate({X_RISE - 26} {HZ - 26})">
            <WeatherGlyph name="sunrise" size={16} />
        </g>
        <g transform="translate({X_SET + 10} {HZ - 26})">
            <WeatherGlyph name="sunset" size={16} />
        </g>

        <text class="foot-tag" x={X_RISE} y={HZ + 24} text-anchor="middle">{riseLabel}</text>
        <text class="foot-tag" x={X_SET} y={HZ + 24} text-anchor="middle">{setLabel}</text>
    {/if}
</svg>

<style>
    .dome {
        position: absolute;
        inset: 0;
        display: block;
        overflow: visible;
    }

    .foot-tag {
        font: 500 var(--t-xs) var(--font-sans);
        fill: var(--ink-soft);
        font-variant-numeric: tabular-nums;
    }
</style>
