<script lang="ts">
    import { W } from "../modules/clock.ts";
    import { CHAIN_H, CHAIN_Y, chainGeometry, isBreakPhase, type PomodoroState } from "../modules/pomodoro.ts";
    import GlowFilters from "./GlowFilters.svelte";

    type Props = {
        state: PomodoroState;
        nowMs: number;
        editing?: boolean;
    };
    let { state, nowMs, editing = false }: Props = $props();

    const uid = $props.id();
    const g = $derived(chainGeometry(state, nowMs, editing));
    const ariaLabel = $derived(
        state.phase === "focus"
            ? `Pomodoro round ${state.round} of ${state.cadence.rounds}`
            : state.phase === "shortBreak"
              ? `Short break after round ${state.round}`
              : `Long break after ${state.cadence.rounds} rounds`,
    );
</script>

<svg class="chain" viewBox="0 0 {W} {CHAIN_H}" width={W} height={CHAIN_H} role="img" aria-label={ariaLabel}>
    <defs>
        <GlowFilters {uid} />
    </defs>

    {#each g.segments as seg, i (i)}
        {const isFocus = $derived(seg.kind === "focus")}
        {const col = $derived(isFocus ? "var(--accent)" : "var(--lunar)")}
        {const yTop = $derived(CHAIN_Y - seg.h / 2)}
        {const w = $derived(seg.x1 - seg.x0)}
        {#if seg.state === "done"}
            <rect
                x={seg.x0}
                y={yTop}
                width={w}
                height={seg.h}
                rx={seg.h / 2}
                fill={col}
                opacity={isFocus ? 0.55 : 0.45}
            />
        {:else if seg.state === "active"}
            <rect x={seg.x0} y={yTop} width={w} height={seg.h} rx={seg.h / 2} fill="var(--track)" />
            <line
                x1={seg.remX}
                x2={seg.x1}
                y1={CHAIN_Y}
                y2={CHAIN_Y}
                stroke={col}
                stroke-width="11"
                opacity="0.28"
                filter="url(#{uid}-soft)"
            />
            <line
                x1={seg.remX}
                x2={seg.x1}
                y1={CHAIN_Y}
                y2={CHAIN_Y}
                stroke={col}
                stroke-width={seg.h}
                stroke-linecap="round"
            />
        {:else if seg.state === "previewFirst"}
            <rect x={seg.x0} y={yTop} width={w} height={seg.h} rx={seg.h / 2} fill="var(--accent)" opacity="0.85" />
        {:else if seg.state === "preview"}
            <rect
                x={seg.x0}
                y={yTop}
                width={w}
                height={seg.h}
                rx={seg.h / 2}
                fill={col}
                opacity={isFocus ? 0.24 : 0.22}
            />
        {:else}
            <rect x={seg.x0} y={yTop} width={w} height={seg.h} rx={seg.h / 2} fill="var(--track)" />
        {/if}

        {#if seg.label}
            <text
                class={["chain-lbl", seg.state === "active" && "active"]}
                x={seg.mid}
                y={CHAIN_Y + 28}
                text-anchor="middle"
            >
                {seg.label}
            </text>
        {/if}
    {/each}

    {#if !editing}
        {const dotCol = $derived(g.lanternLunar || isBreakPhase(state.phase) ? "var(--lunar)" : "var(--accent)")}
        <circle cx={g.lanternX} cy={CHAIN_Y} r="15.5" fill={dotCol} opacity="0.34" filter="url(#{uid}-bloom)" />
        <circle cx={g.lanternX} cy={CHAIN_Y} r="6.2" fill={dotCol} />
        <circle cx={g.lanternX} cy={CHAIN_Y} r="2.85" fill="var(--glass-fallback)" />
    {/if}
</svg>

<style>
    .chain {
        display: block;
        overflow: visible;
    }

    .chain-lbl {
        font: 500 11.5px var(--font-sans);
        fill: var(--ink-muted);
        font-variant-numeric: tabular-nums;
    }

    .chain-lbl.active {
        fill: var(--ink-soft);
    }
</style>
