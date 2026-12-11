<script lang="ts">
    import { untrack } from "svelte";
    import { MediaQuery } from "svelte/reactivity";
    import {
        barPathBuckets,
        liveEnvelope,
        resolveEnvelope,
        silkWaveFromEnvelope,
        type SilkWaveVariant,
    } from "../modules/silkWave.ts";
    import { waveform } from "../modules/waveform.svelte.ts";
    import { clockText } from "../time.ts";

    type Props = {
        peaks: readonly number[];
        observed: readonly boolean[];
        playing?: boolean;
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
        playing = false,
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
    let liveBars = $state.raw<number[]>([]);

    const mode = $derived<SilkWaveVariant>(variant ?? (mini ? "mini" : "full"));
    const compact = $derived(mode !== "full");
    const live = $derived(durationMs <= 0);
    const seekable = $derived(!live && canSeek && Boolean(onseek));
    const activeFrac = $derived(dragging ? dragFrac : Math.min(1, Math.max(0, frac)));
    const samples = $derived(mode === "ribbon" ? 40 : mode === "mini" ? 34 : 78);
    const envFrac = $derived(Math.round(activeFrac * 156) / 156);
    const targetEnv = $derived(
        live ? liveEnvelope(liveBars, samples) : resolveEnvelope(peaks, observed, envFrac, samples),
    );

    let smoothEnv = $state.raw<number[] | null>(null);
    let latestGoal: readonly number[] = [];
    let lastTrackKey: number | undefined;
    let animRaf = 0;
    let lastTick = 0;

    function syncLiveAudio() {
        const calm = reducedMotion.current || document.documentElement.dataset.calm === "true";
        if (!live || !playing || calm) {
            untrack(() => {
                if (liveBars.length > 0) liveBars = [];
            });
            return;
        }
        return waveform.subscribe((frame) => {
            liveBars = frame.bars16;
        });
    }

    function tickSmooth(now: number) {
        const dt = Math.min(0.05, Math.max(0.001, (now - lastTick) / 1000));
        lastTick = now;
        const goal = latestGoal;
        const cur = smoothEnv && smoothEnv.length === goal.length ? smoothEnv : goal;
        const k = 1 - Math.exp(-dt * (live ? 30 : 16));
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
    const barBuckets = $derived(barPathBuckets(geom.bars));
    const playPct = $derived(+(activeFrac * 100).toFixed(3));
    const clipRightPct = $derived(live ? 0 : +((1 - activeFrac) * 100).toFixed(3));

    const isDay = $derived(light.current);
    const topSw = $derived(mode === "ribbon" ? 1.5 : mode === "mini" ? 1.55 : 1.9);
    const botSw = $derived(mode === "ribbon" ? 1.05 : mode === "mini" ? 1.1 : 1.45);
    const restTopSw = $derived(compact ? 1.1 : 1.35);
    const restBotSw = $derived(compact ? 0.9 : 1.15);
    const dotD = $derived(mode === "ribbon" ? 6.6 : mode === "mini" ? 7 : 9.2);
    const glowD = $derived(mode === "ribbon" ? 24 : mode === "mini" ? 26 : 34);
    const padY = $derived(compact ? 3 : 6);
    const lineSw = $derived(mode === "ribbon" ? 1.15 : 1.2);
    const svgClass = $derived(mode === "ribbon" ? "ribbon-svg" : mode === "mini" ? "mini-svg" : "silk-svg");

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

{#snippet waveLayer(played: boolean)}
    <svg
        class={svgClass}
        viewBox="0 0 {geom.width} {geom.height}"
        width={compact ? undefined : geom.width}
        height={compact ? undefined : geom.height}
    >
        {#if played}
            <defs>
                <linearGradient id="sf-{uid}" gradientUnits="userSpaceOnUse" x1="0" x2={geom.width}>
                    <stop offset="0" stop-color={wash} stop-opacity={isDay ? 0.16 : 0.19} />
                    <stop offset="1" stop-color="var(--accent)" stop-opacity={isDay ? 0.24 : 0.28} />
                </linearGradient>
                <linearGradient id="ss-{uid}" gradientUnits="userSpaceOnUse" x1="0" x2={geom.width}>
                    <stop offset="0" stop-color={wash} stop-opacity=".78" />
                    <stop offset="1" stop-color="var(--accent)" />
                </linearGradient>
            </defs>
        {/if}
        <path
            d={geom.areaPath}
            fill={played ? `url(#sf-${uid})` : "var(--ink)"}
            opacity={played ? undefined : isDay ? 0.045 : 0.05}
        />
        {#each barBuckets as b, i (i)}
            <path
                d={b.d}
                fill="none"
                stroke={played ? `url(#ss-${uid})` : "var(--ink-muted)"}
                stroke-width={b.w}
                stroke-linecap="round"
                opacity={+(b.op * (played ? (isDay ? 0.52 : 0.56) : isDay ? 0.24 : 0.26)).toFixed(2)}
            />
        {/each}
        <path
            d={geom.topPath}
            fill="none"
            stroke={played ? `url(#ss-${uid})` : "var(--ink-muted)"}
            stroke-opacity={played ? undefined : ".36"}
            stroke-width={played ? topSw : restTopSw}
            stroke-linecap="round"
        />
        <path
            d={geom.botPath}
            fill="none"
            stroke={played ? `url(#ss-${uid})` : "var(--ink-muted)"}
            stroke-opacity={played ? ".55" : ".22"}
            stroke-width={played ? botSw : restBotSw}
            stroke-linecap="round"
        />
    </svg>
{/snippet}

{#snippet stage()}
    <div class="wave-stage" aria-hidden="true">
        {#if !live}
            {@render waveLayer(false)}
        {/if}

        <div
            class={["wave-played", live && "live"]}
            style:clip-path={live ? undefined : `inset(-8px ${clipRightPct}% -8px 0)`}
        >
            {@render waveLayer(true)}
        </div>

        {#if !live}
            <div
                class="playhead"
                style:transform="translate3d({playPct}%, 0, 0)"
                style:--pad-y="{padY}px"
                style:--line-w="{lineSw}px"
                style:--dot-d="{dotD}px"
                style:--glow-d="{glowD}px"
            >
                <span class="ph-line"></span>
                <span class="ph-glow"></span>
                <span class="ph-dot"></span>
            </div>
        {/if}
    </div>
{/snippet}

{#if live}
    <div
        class={["wave-hit", compact && "mini", mode === "ribbon" && "ribbon"]}
        role="img"
        aria-label={playing ? "Audio waveform" : "Audio paused"}
        {@attach syncLiveAudio}
        {@attach syncSmoothEnv}
        {@attach stopSmoothEnv}
    >
        {@render stage()}
    </div>
{:else}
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
        {@attach syncLiveAudio}
        {@attach syncSmoothEnv}
        {@attach stopSmoothEnv}
        {onpointerdown}
        {onpointermove}
        {onpointerup}
        {onpointercancel}
        onpointerleave={() => (hoverFrac = null)}
        {onkeydown}
    >
        {@render stage()}
        {#if tipFrac !== null}
            <span class="tip float on" style:left="{Math.min(0.9, Math.max(0.1, tipFrac)) * 100}%" aria-hidden="true"
                >{tipText}</span
            >
        {/if}
    </div>
{/if}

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
        padding: 4px 8px;
        border-radius: 8px;
        font: 400 var(--t-xs)/1.2 var(--font-sans);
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

    .wave-stage {
        position: relative;
        width: 100%;
    }

    .wave-played {
        position: absolute;
        inset: 0;
        pointer-events: none;
        transform: translateZ(0);
    }

    .wave-played.live {
        position: relative;
        inset: auto;
    }

    .playhead {
        position: absolute;
        inset: 0;
        pointer-events: none;
        will-change: transform;
    }

    .ph-line {
        position: absolute;
        left: 0;
        top: var(--pad-y);
        bottom: var(--pad-y);
        width: var(--line-w);
        translate: -50% 0;
        border-radius: 999px;
        background: var(--accent);
        opacity: 0.42;
    }

    .ph-glow {
        position: absolute;
        left: 0;
        top: 50%;
        width: var(--glow-d);
        height: var(--glow-d);
        translate: -50% -50%;
        border-radius: 999px;
        background: radial-gradient(circle, color-mix(in oklab, var(--accent) 44%, transparent), transparent 70%);
    }

    .ph-dot {
        position: absolute;
        left: 0;
        top: 50%;
        width: var(--dot-d);
        height: var(--dot-d);
        translate: -50% -50%;
        border-radius: 999px;
        background: var(--accent);
        display: grid;
        place-items: center;
    }

    .ph-dot::after {
        content: "";
        width: 44%;
        height: 44%;
        border-radius: 999px;
        background: var(--glass-fill);
    }

    .silk-svg {
        display: block;
        width: 100%;
        height: 72px;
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
