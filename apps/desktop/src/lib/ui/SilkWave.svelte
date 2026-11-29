<script lang="ts">
    import { MediaQuery } from "svelte/reactivity";
    import { silkWaveGeometry } from "../modules/silkWave.ts";
    import { clockText } from "../time.ts";

    type Props = {
        peaks: readonly number[];
        observed: readonly boolean[];
        bars16: readonly number[];
        playing: boolean;
        frac: number;
        durationMs: number;
        canSeek: boolean;
        wash?: string;
        mini?: boolean;
        onseek?: (positionMs: number) => void;
    };

    let {
        peaks,
        observed,
        bars16,
        playing,
        frac,
        durationMs,
        canSeek,
        wash = "var(--cover-wash)",
        mini = false,
        onseek,
    }: Props = $props();

    const light = new MediaQuery("(prefers-color-scheme: light)");
    const uid = $props.id();

    let dragging = $state(false);
    let dragFrac = $state(0);

    const seekable = $derived(canSeek && durationMs > 0 && Boolean(onseek));
    const activeFrac = $derived(dragging ? dragFrac : Math.min(1, Math.max(0, frac)));
    const geom = $derived(silkWaveGeometry(peaks, observed, bars16, playing, activeFrac, { mini }));

    const isDay = $derived(light.current);
    const topSw = $derived(mini ? 1.55 : 1.9);
    const botSw = $derived(mini ? 1.1 : 1.45);
    const restTopSw = $derived(mini ? 1.1 : 1.35);
    const restBotSw = $derived(mini ? 0.9 : 1.15);
    const dotR = $derived(mini ? 3.5 : 4.6);
    const padY = $derived(mini ? 3 : 6);
    const blurSd = $derived(mini ? 2.4 : 3.4);

    const durationSec = $derived(Math.round(durationMs / 1000));
    const elapsedMs = $derived(Math.round(activeFrac * durationMs));
    const elapsedSec = $derived(Math.round(elapsedMs / 1000));
    const valueText = $derived(`${clockText(elapsedMs).main} of ${clockText(durationMs).main}`);

    function fracFromPointer(e: PointerEvent): number {
        const rect = (e.currentTarget as Element).getBoundingClientRect();
        if (rect.width <= 0) return 0;
        return Math.min(1, Math.max(0, (e.clientX - rect.left) / rect.width));
    }

    function onpointerdown(e: PointerEvent) {
        if (!seekable || e.button !== 0) return;
        (e.currentTarget as Element).setPointerCapture(e.pointerId);
        dragging = true;
        dragFrac = fracFromPointer(e);
    }

    function onpointermove(e: PointerEvent) {
        if (!dragging) return;
        dragFrac = fracFromPointer(e);
    }

    function onpointerup(e: PointerEvent) {
        if (!dragging) return;
        const targetFrac = fracFromPointer(e);
        dragging = false;
        onseek?.(Math.round(targetFrac * durationMs));
    }

    function onpointercancel() {
        dragging = false;
    }

    function onkeydown(e: KeyboardEvent) {
        if (!seekable) return;
        let nextMs: number | null = null;
        if (e.key === "ArrowLeft") nextMs = Math.max(0, elapsedMs - 5_000);
        else if (e.key === "ArrowRight") nextMs = Math.min(durationMs, elapsedMs + 5_000);
        else if (e.key === "Home") nextMs = 0;
        else if (e.key === "End") nextMs = durationMs;
        if (nextMs === null) return;
        e.preventDefault();
        onseek?.(nextMs);
    }
</script>

<div
    class={["wave-hit", mini && "mini", seekable && "seekable"]}
    role="slider"
    tabindex={seekable ? 0 : -1}
    aria-label="Track position"
    aria-valuemin={0}
    aria-valuemax={durationSec}
    aria-valuenow={elapsedSec}
    aria-valuetext={valueText}
    aria-disabled={!seekable}
    {onpointerdown}
    {onpointermove}
    {onpointerup}
    {onpointercancel}
    {onkeydown}
>
    <svg
        class={mini ? "mini-svg" : "silk-svg"}
        viewBox="0 0 {geom.width} {geom.height}"
        width={mini ? undefined : geom.width}
        height={mini ? undefined : geom.height}
        aria-hidden="true"
    >
        <defs>
            <filter id="sb-{uid}" x="-90%" y="-90%" width="280%" height="280%">
                <feGaussianBlur stdDeviation={blurSd} />
            </filter>
            <clipPath id="cp-{uid}">
                <rect x="0" y="0" width={geom.playheadX} height={geom.height} />
            </clipPath>
            <clipPath id="cr-{uid}">
                <rect x={geom.playheadX} y="0" width={geom.width - geom.playheadX} height={geom.height} />
            </clipPath>
            <linearGradient id="sf-{uid}" x1="0" x2="1">
                <stop offset="0" stop-color={wash} stop-opacity={isDay ? 0.16 : 0.19} />
                <stop offset="1" stop-color="var(--accent)" stop-opacity={isDay ? 0.24 : 0.28} />
            </linearGradient>
            <linearGradient id="ss-{uid}" gradientUnits="userSpaceOnUse" x1="0" x2={Math.max(1, geom.playheadX)}>
                <stop offset="0" stop-color={wash} stop-opacity=".78" />
                <stop offset="1" stop-color="var(--accent)" />
            </linearGradient>
        </defs>

        <g clip-path="url(#cr-{uid})">
            <path d={geom.areaPath} fill="var(--ink)" opacity={isDay ? 0.045 : 0.05} />
            {#each geom.bars as b, i (i)}
                <rect
                    x={b.x}
                    y={b.y}
                    width={b.w}
                    height={b.h}
                    rx={(b.w / 2).toFixed(2)}
                    fill="var(--ink-muted)"
                    opacity={+(b.op * (isDay ? 0.24 : 0.26)).toFixed(2)}
                />
            {/each}
            <path
                d={geom.topPath}
                fill="none"
                stroke="var(--ink-muted)"
                stroke-opacity=".36"
                stroke-width={restTopSw}
                stroke-linecap="round"
            />
            <path
                d={geom.botPath}
                fill="none"
                stroke="var(--ink-muted)"
                stroke-opacity=".22"
                stroke-width={restBotSw}
                stroke-linecap="round"
            />
        </g>

        <g clip-path="url(#cp-{uid})">
            <path d={geom.areaPath} fill="url(#sf-{uid})" />
            {#each geom.bars as b, i (i)}
                <rect
                    x={b.x}
                    y={b.y}
                    width={b.w}
                    height={b.h}
                    rx={(b.w / 2).toFixed(2)}
                    fill="url(#ss-{uid})"
                    opacity={+(b.op * (isDay ? 0.52 : 0.56)).toFixed(2)}
                />
            {/each}
            <path d={geom.topPath} fill="none" stroke="url(#ss-{uid})" stroke-width={topSw} stroke-linecap="round" />
            <path
                d={geom.botPath}
                fill="none"
                stroke="url(#ss-{uid})"
                stroke-opacity=".55"
                stroke-width={botSw}
                stroke-linecap="round"
            />
        </g>

        <line
            x1={geom.playheadX}
            x2={geom.playheadX}
            y1={padY}
            y2={geom.height - padY}
            stroke="var(--accent)"
            stroke-opacity=".42"
            stroke-width="1.2"
            stroke-linecap="round"
        />
        <circle
            cx={geom.playheadX}
            cy={geom.mid}
            r={(dotR * 2.5).toFixed(1)}
            fill="var(--accent)"
            opacity=".34"
            filter="url(#sb-{uid})"
        />
        <circle cx={geom.playheadX} cy={geom.mid} r={dotR} fill="var(--accent)" />
        <circle cx={geom.playheadX} cy={geom.mid} r={(dotR * 0.44).toFixed(1)} fill="var(--glass-fill)" />
    </svg>
</div>

<style>
    .wave-hit {
        display: block;
        width: 100%;
        border-radius: 10px;
        touch-action: none;
    }

    .wave-hit.seekable {
        cursor: pointer;
    }

    .wave-hit.mini {
        flex: 1;
        min-width: 0;
    }

    .silk-svg {
        display: block;
        width: 100%;
        height: 56px;
        overflow: visible;
    }

    .mini-svg {
        display: block;
        width: 100%;
        height: 28px;
        overflow: visible;
    }
</style>
