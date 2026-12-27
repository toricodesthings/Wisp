<script lang="ts">
    import { FUSE_Y, TRACK_H, TRACK_X0, TRACK_X1, W, fuseGeometry } from "../modules/clock.ts";
    import { duration, type ClockFormat } from "../time.ts";
    import GlowFilters from "./GlowFilters.svelte";

    type Props = {
        totalMs: number;
        spentMs: number;
        startMin: number;
        unstarted: boolean;
        editing?: boolean;
        isDay: boolean;
        format?: ClockFormat;
        onchange?: (ms: number) => void;
    };
    let { totalMs, spentMs, startMin, unstarted, editing = false, isDay, format, onchange }: Props = $props();

    const uid = $props.id();
    const g = $derived(
        fuseGeometry({
            totalMin: totalMs / 60_000,
            spentMin: spentMs / 60_000,
            startMin,
            unstarted,
            format,
        }),
    );

    let dragging = $state(false);
    let dragScaleMax = 60;

    function pickAt(clientX: number, rect: DOMRect) {
        if (!onchange) return;
        const vx = ((clientX - rect.left) / rect.width) * W;
        const frac = Math.min(1, Math.max(0, (vx - TRACK_X0) / (TRACK_X1 - TRACK_X0)));
        const mins = Math.max(1, Math.min(180, Math.round(frac * dragScaleMax)));
        onchange(mins * 60_000);
    }

    function onpointerdown(e: PointerEvent & { currentTarget: SVGSVGElement }) {
        if (!unstarted || !onchange || e.button !== 0) return;
        e.currentTarget.setPointerCapture(e.pointerId);
        dragging = true;
        dragScaleMax = g.scaleMax;
        pickAt(e.clientX, e.currentTarget.getBoundingClientRect());
    }

    function onpointermove(e: PointerEvent & { currentTarget: SVGSVGElement }) {
        if (!dragging) return;
        pickAt(e.clientX, e.currentTarget.getBoundingClientRect());
    }

    function onpointerup() {
        dragging = false;
    }

    function onkeydown(e: KeyboardEvent) {
        if (!unstarted || !onchange) return;
        const step = (e.shiftKey ? 5 : 1) * 60_000;
        let nextMs: number | null = null;
        if (e.key === "ArrowRight" || e.key === "ArrowUp") nextMs = totalMs + step;
        else if (e.key === "ArrowLeft" || e.key === "ArrowDown") nextMs = totalMs - step;
        else if (e.key === "Home") nextMs = 60_000;
        else if (e.key === "End") nextMs = g.scaleMax * 60_000;
        else return;
        e.preventDefault();
        e.stopPropagation();
        onchange(Math.max(60_000, Math.min(180 * 60_000, nextMs)));
    }

    const a11y = $derived(
        unstarted
            ? ({
                  role: "slider",
                  tabindex: 0,
                  "aria-label": "Timer duration",
                  "aria-valuemin": 1,
                  "aria-valuemax": 180,
                  "aria-valuenow": Math.round(totalMs / 60_000),
                  "aria-valuetext": duration(totalMs),
              } as const)
            : ({ role: "img", "aria-label": "Timer progress" } as const),
    );
</script>

<svg
    class={["fuse", unstarted && "interactive", dragging && "dragging"]}
    viewBox="0 0 {W} {TRACK_H}"
    width={W}
    height={TRACK_H}
    {...a11y}
    {onpointerdown}
    {onpointermove}
    {onpointerup}
    onpointercancel={onpointerup}
    {onkeydown}
>
    <defs>
        <GlowFilters {uid} />
        <linearGradient id="{uid}-ember" gradientUnits="userSpaceOnUse" x1={g.litA} x2={g.litB}>
            <stop offset="0" stop-color="var(--accent)" stop-opacity={unstarted ? (isDay ? 0.56 : 0.62) : 1} />
            <stop offset="1" stop-color="var(--accent)" stop-opacity={unstarted ? 1 : isDay ? 0.52 : 0.58} />
        </linearGradient>
    </defs>

    <line
        x1={TRACK_X0}
        x2={TRACK_X1}
        y1={FUSE_Y}
        y2={FUSE_Y}
        stroke="var(--track)"
        stroke-width="5"
        stroke-linecap="round"
    />
    <line
        x1={g.litA}
        x2={g.litB}
        y1={FUSE_Y}
        y2={FUSE_Y}
        stroke="url(#{uid}-ember)"
        stroke-width="11"
        opacity={unstarted ? 0.22 : 0.3}
        filter="url(#{uid}-soft)"
    />
    <line
        x1={g.litA}
        x2={g.litB}
        y1={FUSE_Y}
        y2={FUSE_Y}
        stroke="url(#{uid}-ember)"
        stroke-width="5"
        stroke-linecap="round"
        opacity={unstarted ? 0.85 : 1}
    />

    {#each g.ticks as t, i (i)}
        <line
            x1={t.x}
            x2={t.x}
            y1={FUSE_Y + 12}
            y2={FUSE_Y + (t.major ? 20 : 16)}
            stroke="var(--ink-muted)"
            stroke-opacity={t.major ? 0.78 : 0.36}
            stroke-width={t.major ? 1.3 : 1}
            stroke-linecap="round"
        />
    {/each}
    {#each g.labels as lbl, i (i)}
        <text class="fuse-lbl" x={lbl.x} y={FUSE_Y + 38} text-anchor="middle">{lbl.text}</text>
    {/each}

    <g class="handle" style:translate="{g.handleX}px 0">
        <circle
            cx="0"
            cy={FUSE_Y}
            r="12.5"
            fill="none"
            stroke="var(--accent)"
            stroke-opacity={editing || dragging ? 0.68 : 0.34}
            stroke-width="1.2"
        />
        <circle cx="0" cy={FUSE_Y} r="16.12" fill="var(--accent)" opacity="0.34" filter="url(#{uid}-bloom)" />
        <circle cx="0" cy={FUSE_Y} r="6.2" fill="var(--accent)" />
        <circle cx="0" cy={FUSE_Y} r="2.85" fill="var(--accent-ink)" />
    </g>
</svg>

<style>
    .fuse {
        display: block;
        overflow: visible;
    }

    .fuse.interactive {
        cursor: grab;
        touch-action: none;
    }

    .fuse.dragging {
        cursor: grabbing;
    }

    .handle {
        transition: translate 240ms var(--ease-unfold);
    }

    .fuse.dragging .handle {
        transition-duration: 0ms;
    }

    @media (prefers-reduced-motion: reduce) {
        .handle {
            transition-duration: 1ms;
        }
    }

    :global(:root[data-calm="true"]) .handle {
        transition-duration: 1ms;
    }

    .fuse-lbl {
        font: 500 12px var(--font-sans);
        fill: var(--ink-soft);
        font-variant-numeric: tabular-nums;
    }
</style>
