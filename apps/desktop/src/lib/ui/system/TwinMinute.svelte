<script lang="ts">
    import { system } from "../../modules/system.svelte.ts";
    import { agoLabel, rate, scrubAt, smooth } from "../../modules/system.ts";
    import ScrubPill from "./ScrubPill.svelte";

    type Props = { down: readonly number[]; up: readonly number[] };
    let { down, up }: Props = $props();
    const id = $props.id();
    const W = 344;
    const H = 190;
    const mid = H / 2;
    // Each half has its own scale and peak, so a quiet upload stays readable beside a busy download.
    const half = (a: readonly number[], dir: 1 | -1) => {
        const max = Math.max(...a, 0.1) * 1.15;
        return a.map((v, i): [number, number] => [
            (i / (a.length - 1)) * (W - 4) + 2,
            mid - dir * (v / max) * (mid - 18),
        ]);
    };
    const d = $derived(half(down, 1));
    const u = $derived(half(up, -1));
    let svg = $state<SVGSVGElement>();
    let at = $state<number | null>(null);
    const move = (e: PointerEvent) => (at = svg ? scrubAt(e, svg, 2, W - 4, down.length) : null);
    const dl = $derived(smooth(d));
    const ul = $derived(smooth(u));
</script>

<svg
    bind:this={svg}
    class="twin"
    width={W}
    height={H}
    viewBox="0 0 {W} {H}"
    aria-hidden="true"
    onpointermove={move}
    onpointerleave={() => (at = null)}
>
    <defs>
        <linearGradient id="{id}-d" x1="0" x2="0" y1="0" y2="1">
            <stop offset="0" stop-color="var(--accent)" stop-opacity=".3" />
            <stop offset="1" stop-color="var(--accent)" stop-opacity="0" />
        </linearGradient>
        <linearGradient id="{id}-u" x1="0" x2="0" y1="1" y2="0">
            <stop offset="0" stop-color="var(--sys-room)" stop-opacity=".3" />
            <stop offset="1" stop-color="var(--sys-room)" stop-opacity="0" />
        </linearGradient>
    </defs>
    <line x1="0" x2={W} y1={mid} y2={mid} stroke="var(--track)" />
    {#key system.now}
        <g class="feed" style:--step="{(W - 4) / (down.length - 1)}px">
            <path d="{dl} L{d.at(-1)![0]} {mid} L{d[0][0]} {mid}Z" fill="url(#{id}-d)" />
            <path d={dl} fill="none" stroke="var(--accent)" stroke-width="1.8" stroke-linecap="round" />
            <path d="{ul} L{u.at(-1)![0]} {mid} L{u[0][0]} {mid}Z" fill="url(#{id}-u)" />
            <path d={ul} fill="none" stroke="var(--sys-room)" stroke-width="1.6" stroke-linecap="round" />
            <circle
                cx={d.at(-1)![0]}
                cy={d.at(-1)![1]}
                r="3.2"
                fill="var(--accent)"
                stroke="var(--glass-fallback)"
                stroke-width="1.6"
            />
        </g>
    {/key}
    <text x="2" y="10" class="tl">↓ Download · peak {rate(Math.max(...down))}</text>
    <text x="2" y={H - 2} class="tl">↑ Upload · peak {rate(Math.max(...up))}</text>
    {#if at !== null}
        {@const x = d[at][0]}
        <line x1={x} x2={x} y1="14" y2={H - 14} stroke="var(--ink)" stroke-opacity=".2" stroke-dasharray="2.5 3" />
        <circle cx={x} cy={d[at][1]} r="4" fill="var(--accent)" stroke="var(--glass-fallback)" stroke-width="1.8" />
        <circle cx={x} cy={u[at][1]} r="4" fill="var(--sys-room)" stroke="var(--glass-fallback)" stroke-width="1.8" />
        <ScrubPill
            {x}
            y={mid - 9.5}
            w={176}
            min={0}
            max={W}
            text="↓ {rate(down[at])} · ↑ {rate(up[at])} · {agoLabel(at, down.length)}"
        />
    {/if}
</svg>

<style>
    .twin {
        cursor: crosshair;
    }

    .tl {
        font: 500 10.5px var(--font-display);
        fill: var(--ink-muted);
    }
</style>
