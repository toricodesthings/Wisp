<script lang="ts">
    import { agoLabel, peak, scrubAt, smooth } from "../../modules/system.ts";
    import ScrubPill from "./ScrubPill.svelte";

    type Props = { series: readonly number[]; room?: boolean };
    let { series, room = false }: Props = $props();
    const id = $props.id();
    const W = 344;
    const H = 176;
    const PAD_L = 34;
    const PAD_T = 26;
    const y = (v: number) => H - 4 - (v / 100) * (H - 4 - PAD_T);
    const pts = $derived(
        series.map((v, i): [number, number] => [(i / (series.length - 1)) * (W - PAD_L - 3) + PAD_L, y(v)]),
    );
    const line = $derived(smooth(pts));
    const end = $derived(pts[pts.length - 1]);
    let svg = $state<SVGSVGElement>();
    let at = $state<number | null>(null);
    const move = (e: PointerEvent) => (at = svg ? scrubAt(e, svg, PAD_L, W - PAD_L - 3, series.length) : null);
    const color = $derived(room ? "var(--sys-room)" : "var(--accent)");
</script>

<div class="minute carved">
    <div class="top">
        <span class="micro-l">Last minute</span>
        <b>Peak {peak(series)}%</b>
    </div>
    <svg
        bind:this={svg}
        class="trace"
        width={W}
        height={H}
        viewBox="0 0 {W} {H}"
        aria-hidden="true"
        onpointermove={move}
        onpointerleave={() => (at = null)}
    >
        <defs>
            <linearGradient id="{id}-fill" x1="0" x2="0" y1="0" y2="1">
                <stop offset="0" stop-color={color} stop-opacity=".26" />
                <stop offset="1" stop-color={color} stop-opacity="0" />
            </linearGradient>
        </defs>
        {#each [0, 50, 100] as g (g)}
            <line x1={PAD_L} x2={W} y1={y(g)} y2={y(g)} stroke="var(--track)" stroke-dasharray="2 4" />
            {#if g}
                <text x="0" y={y(g) + 3.5} class="tick">{g}%</text>
            {/if}
        {/each}
        <path d="{line} L{end[0]} {H} L{pts[0][0]} {H}Z" fill="url(#{id}-fill)" />
        <path d={line} fill="none" stroke={color} stroke-width="1.8" stroke-linecap="round" />
        <circle cx={end[0]} cy={end[1]} r="3.2" fill={color} stroke="var(--glass-fallback)" stroke-width="1.6" />
        {#if at !== null}
            {@const [x, py] = pts[at]}
            <line
                x1={x}
                x2={x}
                y1={PAD_T}
                y2={H - 4}
                stroke="var(--ink)"
                stroke-opacity=".2"
                stroke-dasharray="2.5 3"
            />
            <circle cx={x} cy={py} r="4.2" fill={color} stroke="var(--glass-fallback)" stroke-width="2" />
            <ScrubPill
                {x}
                y={0}
                w={104}
                min={PAD_L}
                max={W}
                text="{Math.round(series[at])}% · {agoLabel(at, series.length)}"
            />
        {/if}
    </svg>
    <div class="axis"><span>1 min ago</span><span>30 s</span><span>Now</span></div>
</div>

<style>
    .minute {
        display: flex;
        flex-direction: column;
        padding: 14px 16px 12px;
    }

    .top {
        display: flex;
        justify-content: space-between;
        align-items: baseline;
        margin-bottom: 8px;
    }

    .micro-l {
        font: 500 10px/1 var(--font-display);
        letter-spacing: 0.04em;
        text-transform: uppercase;
        color: var(--ink-muted);
    }

    b {
        font: 500 12.5px/1 var(--font-display);
        font-variant-numeric: tabular-nums;
        color: var(--ink-soft);
    }

    .trace {
        margin-top: auto;
        cursor: crosshair;
    }

    .tick {
        fill: var(--ink-muted);
        font: 10px var(--font-display);
    }

    .axis {
        display: flex;
        justify-content: space-between;
        margin: 6px 0 0 34px;
        font: 400 10.5px/1 var(--font-display);
        color: var(--ink-muted);
    }
</style>
