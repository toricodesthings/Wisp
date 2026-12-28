<script lang="ts">
    import { MediaQuery } from "svelte/reactivity";
    import {
        computeScrubIndex,
        downsampleCandles,
        downsamplePoints,
        formatAxisTime,
        formatScrubTime,
        type ChartMode,
        type MarketKind,
        type OhlcPoint,
        type Timeframe,
    } from "../../modules/finance.ts";
    import { smooth } from "../../modules/system.ts";

    type Props = {
        candles: readonly OhlcPoint[];
        prevClose: number;
        market: MarketKind;
        timeframe: Timeframe;
        mode?: ChartMode;
        width?: number;
        height?: number;
        stale?: boolean;
        liveGuide?: boolean;
        label?: string;
        onscrub?: (point: OhlcPoint | null, index: number | null) => void;
    };
    let {
        candles,
        prevClose,
        market,
        timeframe,
        mode = "line",
        width = 376,
        height = 122,
        stale = false,
        liveGuide = false,
        label = "Price chart",
        onscrub,
    }: Props = $props();

    const light = new MediaQuery("(prefers-color-scheme: light)");
    const uid = $props.id();

    let scrubIndex = $state<number | null>(null);
    let svgEl = $state<SVGSVGElement>();

    const padL = 8;
    const padR = 54;
    const padT = 16;
    const padB = 22;
    const cw = $derived(width - padL - padR);
    const ch = $derived(height - padT - padB);

    const safePrev = $derived(Number.isFinite(prevClose) ? prevClose : 0);
    const pts = $derived(
        candles.length > 0
            ? mode === "candle"
                ? downsampleCandles(candles)
                : downsamplePoints(candles)
            : [{ t: Date.now(), o: safePrev, h: safePrev, l: safePrev, c: safePrev }],
    );
    const lastClose = $derived(pts[pts.length - 1]?.c ?? safePrev);
    const diff = $derived(lastClose - safePrev);
    const tone = $derived(diff > 0 ? "var(--fin-up)" : diff < 0 ? "var(--fin-down)" : "var(--accent)");

    const bounds = $derived.by(() => {
        let lo = safePrev;
        let hi = safePrev;
        for (const p of pts) {
            if (p.l < lo) lo = p.l;
            if (p.h > hi) hi = p.h;
            if (p.c < lo) lo = p.c;
            if (p.c > hi) hi = p.c;
        }
        const margin = (hi - lo) * 0.14 || Math.max(Math.abs(lo) * 0.01, 1);
        return { min: lo - margin, max: hi + margin };
    });

    function xOf(i: number): number {
        if (pts.length <= 1) return padL + cw;
        return padL + (i / (pts.length - 1)) * cw;
    }

    function yOf(v: number): number {
        const span = bounds.max - bounds.min || 1;
        return padT + ch - ((v - bounds.min) / span) * ch;
    }

    function fmtAxis(v: number): string {
        if (market === "bond") return `${v.toFixed(2)}%`;
        if (Math.abs(v) >= 10_000) return `${(v / 1000).toFixed(1)}k`;
        if (Math.abs(v) >= 1000) return Math.round(v).toLocaleString("en-US");
        if (Math.abs(v) < 1) return v.toFixed(3);
        return v.toFixed(1);
    }

    const gridLevels = $derived.by(() => {
        const span = bounds.max - bounds.min;
        return [bounds.max - span * 0.15, (bounds.max + bounds.min) / 2, bounds.min + span * 0.15];
    });

    const linePaths = $derived.by(() => {
        if (pts.length === 0) return { line: "", area: "" };
        const line = smooth(pts.map((p, i): [number, number] => [xOf(i), yOf(p.c)]));
        const lx = xOf(pts.length - 1).toFixed(1);
        const area = `${line} L ${lx} ${(padT + ch).toFixed(1)} L ${xOf(0).toFixed(1)} ${(padT + ch).toFixed(1)} Z`;
        return { line, area };
    });

    const candleWidth = $derived(Math.max(4, Math.min(9.5, (cw / Math.max(1, pts.length)) * 0.56)));

    const timeTicks = $derived.by(() => {
        const count = Math.min(6, pts.length);
        if (count <= 1) return [];
        const out: { x: number; text: string; anchor: "start" | "middle" | "end" }[] = [];
        for (let i = 0; i < count; i++) {
            const idx = Math.round((i / (count - 1)) * (pts.length - 1));
            out.push({
                x: xOf(idx),
                text: formatAxisTime(pts[idx].t, timeframe),
                anchor: i === 0 ? "start" : i === count - 1 ? "end" : "middle",
            });
        }
        return out;
    });

    const scrubbed = $derived(scrubIndex !== null ? (pts[scrubIndex] ?? null) : null);
    const scrubX = $derived(scrubIndex !== null ? xOf(scrubIndex) : 0);
    const scrubY = $derived(scrubbed ? yOf(scrubbed.c) : 0);
    const scrubPillX = $derived(Math.max(padL, Math.min(padL + cw - 86, scrubX - 43)));

    function setScrub(idx: number | null) {
        scrubIndex = idx;
        onscrub?.(idx !== null ? (pts[idx] ?? null) : null, idx);
    }

    function onPointerMove(e: PointerEvent) {
        if (!svgEl || pts.length <= 1) return;
        const rect = svgEl.getBoundingClientRect();
        const plotLeft = rect.left + (padL / width) * rect.width;
        const plotWidth = (cw / width) * rect.width;
        setScrub(computeScrubIndex(e.clientX, plotLeft, plotWidth, pts.length));
    }

    function onPointerLeave() {
        setScrub(null);
    }

    function onKeyDown(e: KeyboardEvent) {
        if (pts.length <= 1) return;
        if (e.key === "Escape") {
            if (scrubIndex !== null) {
                e.preventDefault();
                e.stopPropagation();
                setScrub(null);
            }
            return;
        }
        if (e.key === "ArrowLeft") {
            e.preventDefault();
            const cur = scrubIndex ?? pts.length - 1;
            setScrub(Math.max(0, cur - 1));
        } else if (e.key === "ArrowRight") {
            e.preventDefault();
            const cur = scrubIndex ?? 0;
            setScrub(Math.min(pts.length - 1, cur + 1));
        }
    }
</script>

<svg
    bind:this={svgEl}
    class="fin-chart-svg"
    viewBox="0 0 {width} {height}"
    {height}
    role="slider"
    aria-label={label}
    aria-valuemin={0}
    aria-valuemax={pts.length - 1}
    aria-valuenow={scrubIndex ?? pts.length - 1}
    aria-valuetext={scrubbed ? `${formatAxisTime(scrubbed.t, timeframe)}, ${fmtAxis(scrubbed.c)}` : fmtAxis(lastClose)}
    tabindex="0"
    onpointermove={onPointerMove}
    onpointerleave={onPointerLeave}
    onblur={onPointerLeave}
    onkeydown={onKeyDown}
>
    <defs>
        <linearGradient id="{uid}-area" x1="0" y1={padT} x2="0" y2={padT + ch} gradientUnits="userSpaceOnUse">
            <stop offset="0" stop-color={tone} stop-opacity={light.current ? 0.18 : 0.22} />
            <stop offset="0.72" stop-color={tone} stop-opacity={light.current ? 0.04 : 0.05} />
            <stop offset="1" stop-color={tone} stop-opacity="0" />
        </linearGradient>
        <linearGradient id="{uid}-edge">
            <stop offset="0" stop-color="white" stop-opacity="0" />
            <stop offset="0.04" stop-color="white" />
            <stop offset="0.96" stop-color="white" />
            <stop offset="1" stop-color="white" stop-opacity="0" />
        </linearGradient>
        <mask id="{uid}-fade">
            <rect {width} {height} fill="url(#{uid}-edge)" />
        </mask>
        <filter id="{uid}-bloom" x="-60%" y="-60%" width="220%" height="220%">
            <feGaussianBlur stdDeviation="3.2" />
        </filter>
    </defs>

    {#each gridLevels as v (v)}
        {const y = $derived(yOf(v))}
        <line
            x1={padL}
            y1={y.toFixed(1)}
            x2={padL + cw}
            y2={y.toFixed(1)}
            stroke="var(--ink)"
            stroke-opacity={light.current ? 0.055 : 0.05}
            stroke-width="1"
        />
        <text
            x={width - 4}
            y={(y + 3.5).toFixed(1)}
            text-anchor="end"
            font-size="11"
            fill="var(--ink-muted)"
            opacity="0.78"
        >
            {fmtAxis(v)}
        </text>
    {/each}

    <line
        x1={padL}
        y1={yOf(safePrev).toFixed(1)}
        x2={padL + cw}
        y2={yOf(safePrev).toFixed(1)}
        stroke="var(--ink-muted)"
        stroke-opacity="0.3"
        stroke-width="1"
        stroke-dasharray="3 3.5"
    />

    {#if liveGuide && !stale}
        <line
            x1={padL}
            y1={yOf(lastClose).toFixed(1)}
            x2={padL + cw + 4}
            y2={yOf(lastClose).toFixed(1)}
            stroke={tone}
            stroke-opacity="0.35"
            stroke-width="1"
            stroke-dasharray="2 3"
        />
    {/if}

    {#if mode === "candle"}
        {#each pts as p, i (p.t)}
            {const isUp = $derived(p.c >= p.o)}
            {const c = $derived(isUp ? "var(--fin-up)" : "var(--fin-down)")}
            {const x = $derived(xOf(i))}
            {const yTop = $derived(yOf(Math.max(p.o, p.c)))}
            {const yBot = $derived(yOf(Math.min(p.o, p.c)))}
            {const bh = $derived(Math.max(2.5, yBot - yTop))}
            {const isScrub = $derived(scrubIndex === i)}
            <line
                x1={x.toFixed(1)}
                y1={yOf(p.h).toFixed(1)}
                x2={x.toFixed(1)}
                y2={yOf(p.l).toFixed(1)}
                stroke={c}
                stroke-opacity={isScrub ? 0.95 : 0.6}
                stroke-width={isScrub ? 1.5 : 1.25}
                stroke-linecap="round"
            />
            <rect
                x={(x - candleWidth / 2).toFixed(1)}
                y={yTop.toFixed(1)}
                width={candleWidth.toFixed(1)}
                height={bh.toFixed(1)}
                rx="2"
                fill={c}
                fill-opacity={isUp ? (isScrub ? 0.22 : 0) : isScrub ? 0.96 : 0.8}
                stroke={isScrub ? "var(--ink)" : c}
                stroke-opacity={isScrub ? 0.68 : 1}
                stroke-width={isScrub ? 1.3 : 1.1}
            />
        {/each}
    {:else}
        <path d={linePaths.area} fill="url(#{uid}-area)" mask="url(#{uid}-fade)" />
        <path
            d={linePaths.line}
            fill="none"
            stroke={tone}
            stroke-width="1.85"
            stroke-linecap="round"
            stroke-linejoin="round"
        />
        {#if !stale}
            <circle
                cx={xOf(pts.length - 1).toFixed(1)}
                cy={yOf(lastClose).toFixed(1)}
                r="9"
                fill={tone}
                opacity="0.28"
                filter="url(#{uid}-bloom)"
            />
            <circle cx={xOf(pts.length - 1).toFixed(1)} cy={yOf(lastClose).toFixed(1)} r="4" fill={tone} />
            <circle
                cx={xOf(pts.length - 1).toFixed(1)}
                cy={yOf(lastClose).toFixed(1)}
                r="1.8"
                fill="var(--glass-fallback)"
            />
        {/if}
    {/if}

    {#if scrubbed}
        <line
            x1={scrubX.toFixed(1)}
            y1={padT}
            x2={scrubX.toFixed(1)}
            y2={padT + ch}
            stroke="var(--ink)"
            stroke-opacity="0.2"
            stroke-width="1"
            stroke-dasharray="2.5 3"
        />
        {#if mode === "line"}
            <circle
                cx={scrubX.toFixed(1)}
                cy={scrubY.toFixed(1)}
                r="4.2"
                fill={tone}
                stroke="var(--glass-fallback)"
                stroke-width="2"
            />
        {/if}
        <rect
            x={scrubPillX.toFixed(1)}
            y="0"
            width="86"
            height="19"
            rx="9.5"
            fill="var(--glass-fallback)"
            stroke="var(--accent)"
            stroke-opacity="0.38"
        />
        <text
            x={(scrubPillX + 43).toFixed(1)}
            y="12.5"
            text-anchor="middle"
            font-size="10.5"
            font-weight="500"
            fill="var(--ink)"
        >
            {formatScrubTime(scrubbed.t, timeframe)}
        </text>
    {/if}

    {#each timeTicks as tick (tick.x)}
        <text
            x={tick.x.toFixed(1)}
            y={height - 4}
            text-anchor={tick.anchor}
            font-size="11"
            fill="var(--ink-muted)"
            opacity="0.75"
        >
            {tick.text}
        </text>
    {/each}
</svg>

<style>
    .fin-chart-svg {
        display: block;
        width: 100%;
        overflow: visible;
        cursor: crosshair;
    }

    .fin-chart-svg text {
        font-family: var(--font-sans);
        font-variant-numeric: tabular-nums;
        pointer-events: none;
    }
</style>
