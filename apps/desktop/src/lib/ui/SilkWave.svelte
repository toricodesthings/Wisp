<script lang="ts">
    import { untrack } from "svelte";
    import { MediaQuery } from "svelte/reactivity";
    import { playheadFor, resolveEnvelope, silkWaveFromEnvelope, type SilkWaveVariant } from "../modules/silkWave.ts";
    import { clockText } from "../time.ts";

    type Props = {
        peaks: readonly number[];
        observed: readonly boolean[];
        frac: number;
        durationMs: number;
        canSeek: boolean;
        wash?: string;
        mini?: boolean;
        variant?: SilkWaveVariant;
        trackKey?: number;
        onseek?: (positionMs: number) => void;
    };

    let {
        peaks,
        observed,
        frac,
        durationMs,
        canSeek,
        wash = "var(--cover-wash)",
        mini = false,
        variant,
        trackKey,
        onseek,
    }: Props = $props();

    const light = new MediaQuery("(prefers-color-scheme: light)");
    const reducedMotion = new MediaQuery("(prefers-reduced-motion: reduce)");
    const uid = $props.id();

    let dragging = $state(false);
    let dragFrac = $state(0);
    let hoverFrac = $state<number | null>(null);

    const mode = $derived<SilkWaveVariant>(variant ?? (mini ? "mini" : "full"));
    const compact = $derived(mode !== "full");
    const seekable = $derived(canSeek && durationMs > 0 && Boolean(onseek));
    const activeFrac = $derived(dragging ? dragFrac : Math.min(1, Math.max(0, frac)));
    const samples = $derived(mode === "ribbon" ? 40 : mode === "mini" ? 34 : 78);
    const envFrac = $derived(Math.round(activeFrac * 156) / 156);
    const targetEnv = $derived(resolveEnvelope(peaks, observed, envFrac, samples));

    let smoothEnv = $state.raw<number[] | null>(null);
    let latestGoal: readonly number[] = [];
    let lastTrackKey: number | undefined;
    let animRaf = 0;
    let lastTick = 0;

    function tickSmooth(now: number) {
        const dt = Math.min(0.05, Math.max(0.001, (now - lastTick) / 1000));
        lastTick = now;
        const goal = latestGoal;
        const cur = smoothEnv && smoothEnv.length === goal.length ? smoothEnv : goal;
        const k = 1 - Math.exp(-dt * 16);
        let maxDiff = 0;
        const next = goal.map((g, i) => {
            const c = cur[i] ?? g;
            const d = g - c;
            const ad = Math.abs(d);
            if (ad > maxDiff) maxDiff = ad;
            return ad < 0.0008 ? g : c + d * k;
        });
        smoothEnv = next;
        animRaf = maxDiff >= 0.0008 ? requestAnimationFrame(tickSmooth) : 0;
    }

    // Glides newly observed loudness buckets into place at 60fps without snapping, sleeping at 0% CPU once settled.
    function syncSmoothEnv() {
        const goal = targetEnv;
        const key = trackKey;
        const calm = reducedMotion.current || document.documentElement.dataset.calm === "true";
        latestGoal = goal;
        if (calm) {
            if (animRaf) {
                cancelAnimationFrame(animRaf);
                animRaf = 0;
            }
            lastTrackKey = key;
            untrack(() => {
                if (smoothEnv !== null) smoothEnv = null;
            });
            return;
        }
        const switchedTrack = key !== undefined && key !== lastTrackKey;
        lastTrackKey = key;
        const initial = untrack(() => smoothEnv === null || smoothEnv.length !== goal.length);
        if (initial || switchedTrack) {
            if (animRaf) {
                cancelAnimationFrame(animRaf);
                animRaf = 0;
            }
            untrack(() => {
                smoothEnv = [...goal];
            });
            return;
        }
        if (!animRaf) {
            lastTick = performance.now();
            animRaf = requestAnimationFrame(tickSmooth);
        }
    }

    function stopSmoothEnv() {
        return () => {
            if (animRaf) {
                cancelAnimationFrame(animRaf);
                animRaf = 0;
            }
        };
    }

    const geom = $derived(silkWaveFromEnvelope(smoothEnv ?? targetEnv, 0, { variant: mode }));
    const playheadX = $derived(playheadFor(activeFrac, geom.width));

    const isDay = $derived(light.current);
    const topSw = $derived(mode === "ribbon" ? 1.5 : mode === "mini" ? 1.55 : 1.9);
    const botSw = $derived(mode === "ribbon" ? 1.05 : mode === "mini" ? 1.1 : 1.45);
    const restTopSw = $derived(compact ? 1.1 : 1.35);
    const restBotSw = $derived(compact ? 0.9 : 1.15);
    const dotR = $derived(mode === "ribbon" ? 3.3 : mode === "mini" ? 3.5 : 4.6);
    const padY = $derived(compact ? 3 : 6);
    const blurSd = $derived(compact ? 2.4 : 3.4);
    const lineSw = $derived(mode === "ribbon" ? 1.15 : 1.2);

    const durationSec = $derived(Math.round(durationMs / 1000));
    const elapsedMs = $derived(Math.round(activeFrac * durationMs));
    const tipFrac = $derived(dragging ? dragFrac : hoverFrac);
    const tipText = $derived(tipFrac === null ? "" : clockText(Math.round(tipFrac * durationMs)).main);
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
        if (e.pointerType === "mouse" && durationMs > 0) hoverFrac = fracFromPointer(e);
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
    class={["wave-hit", compact && "mini", mode === "ribbon" && "ribbon", seekable && "seekable"]}
    role="slider"
    tabindex={seekable ? 0 : -1}
    aria-label="Track position"
    aria-valuemin={0}
    aria-valuemax={durationSec}
    aria-valuenow={elapsedSec}
    aria-valuetext={valueText}
    aria-disabled={!seekable}
    {@attach syncSmoothEnv}
    {@attach stopSmoothEnv}
    {onpointerdown}
    {onpointermove}
    {onpointerup}
    {onpointercancel}
    onpointerleave={() => (hoverFrac = null)}
    {onkeydown}
>
    <svg
        class={mode === "ribbon" ? "ribbon-svg" : mode === "mini" ? "mini-svg" : "silk-svg"}
        viewBox="0 0 {geom.width} {geom.height}"
        width={compact ? undefined : geom.width}
        height={compact ? undefined : geom.height}
        aria-hidden="true"
    >
        <defs>
            <filter id="sb-{uid}" x="-90%" y="-90%" width="280%" height="280%">
                <feGaussianBlur stdDeviation={blurSd} />
            </filter>
            <clipPath id="cp-{uid}">
                <rect x="0" y="0" width={playheadX} height={geom.height} />
            </clipPath>
            <clipPath id="cr-{uid}">
                <rect x={playheadX} y="0" width={Math.max(0, geom.width - playheadX)} height={geom.height} />
            </clipPath>
            <linearGradient id="sf-{uid}" x1="0" x2="1">
                <stop offset="0" stop-color={wash} stop-opacity={isDay ? 0.16 : 0.19} />
                <stop offset="1" stop-color="var(--accent)" stop-opacity={isDay ? 0.24 : 0.28} />
            </linearGradient>
            <linearGradient id="ss-{uid}" gradientUnits="userSpaceOnUse" x1="0" x2={Math.max(1, playheadX)}>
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
            x1={playheadX}
            x2={playheadX}
            y1={padY}
            y2={geom.height - padY}
            stroke="var(--accent)"
            stroke-opacity=".42"
            stroke-width={lineSw}
            stroke-linecap="round"
        />
        <circle
            cx={playheadX}
            cy={geom.mid}
            r={(dotR * 2.5).toFixed(1)}
            fill="var(--accent)"
            opacity=".34"
            filter="url(#sb-{uid})"
        />
        <circle cx={playheadX} cy={geom.mid} r={dotR} fill="var(--accent)" />
        <circle cx={playheadX} cy={geom.mid} r={(dotR * 0.44).toFixed(1)} fill="var(--glass-fill)" />
    </svg>
    <span
        class={["tip", "float", tipFrac !== null && "on"]}
        style:left="{Math.min(0.9, Math.max(0.1, tipFrac ?? 0)) * 100}%"
        aria-hidden="true">{tipText}</span
    >
</div>

<style>
    .wave-hit {
        position: relative;
        display: block;
        width: 100%;
        border-radius: 10px;
        touch-action: none;
    }

    .wave-hit.seekable {
        cursor: pointer;
    }

    .wave-hit.ribbon {
        padding-block: 12px;
        margin-block: -12px;
    }

    .tip {
        position: absolute;
        bottom: calc(100% - 2px);
        translate: -50% 0;
        padding: 2px 6px;
        border-radius: 8px;
        font: 400 11px/1.2 var(--font-sans);
        font-variant-numeric: tabular-nums;
        color: var(--ink-soft);
        white-space: nowrap;
        pointer-events: none;
        opacity: 0;
        transition: opacity 120ms ease-out;
    }

    .tip.on {
        opacity: 1;
    }

    .wave-hit.ribbon .tip {
        top: 0;
        bottom: auto;
    }

    @media (prefers-reduced-motion: reduce) {
        .tip {
            transition-duration: 1ms;
        }
    }

    :global(:root[data-calm="true"]) .tip {
        transition-duration: 1ms;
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

    .ribbon-svg {
        display: block;
        width: 100%;
        height: 34px;
        overflow: visible;
    }
</style>
