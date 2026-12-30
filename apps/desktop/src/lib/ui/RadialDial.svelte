<script lang="ts">
    import Pressable from "./primitives/Pressable.svelte";
    import { DIAL_CX, DIAL_CY, DIAL_SIZE, stopwatchRingGeometry, timerRingGeometry } from "../modules/home.ts";
    import type { TimerStatus } from "../modules/timer.ts";
    import DialHalo from "./DialHalo.svelte";
    import GlowFilters from "./GlowFilters.svelte";
    import Icon from "./Icon.svelte";
    import Button from "./primitives/Button.svelte";

    type Props =
        | {
              kind: "timer";
              status: TimerStatus;
              frac: number;
              isDay: boolean;
              ariaLabel: string;
              ontoggle: () => void;
          }
        | {
              kind: "stopwatch";
              running: boolean;
              lapsChronoMs: number[];
              liveMs: number;
              bestMs: number | null;
              isDay: boolean;
              ariaLabel: string;
              ontoggle: () => void;
          };
    let props: Props = $props();

    const uid = $props.id();
    const isRunning = $derived(props.kind === "timer" ? props.status === "running" : props.running);
    const timerG = $derived(props.kind === "timer" ? timerRingGeometry(props.status, props.frac) : null);
    const swG = $derived(
        props.kind === "stopwatch" ? stopwatchRingGeometry(props.lapsChronoMs, props.liveMs, props.bestMs) : null,
    );
    const ticks = $derived(timerG?.ticks ?? swG?.ticks ?? []);
</script>

<DialHalo color="var(--accent)" pct={isRunning ? "26%" : "20%"} dayPct="16%" size={DIAL_SIZE}>
    <svg class="dial-svg" width={DIAL_SIZE} height={DIAL_SIZE} viewBox="0 0 {DIAL_SIZE} {DIAL_SIZE}" aria-hidden="true">
        <defs>
            <GlowFilters {uid} />
            {#if props.kind === "timer"}
                <linearGradient id="{uid}-emb" x1="0" x2="1" y1="0" y2="1">
                    <stop offset="0" stop-color="var(--wx-sun-top)" />
                    <stop offset="1" stop-color="var(--wx-sun-low)" />
                </linearGradient>
            {/if}
        </defs>
        <circle cx={DIAL_CX} cy={DIAL_CY} r="28.5" fill="none" stroke="var(--track)" stroke-width="2.8" />
        {#each ticks as t, i (i)}
            <line
                x1={t.x1}
                y1={t.y1}
                x2={t.x2}
                y2={t.y2}
                stroke="var(--ink-muted)"
                stroke-opacity={t.cardinal ? 0.42 : 0.2}
                stroke-width="1"
                stroke-linecap="round"
            />
        {/each}

        {#if props.kind === "timer" && timerG}
            {const paused = $derived(props.status === "paused")}
            {const col = $derived(isRunning ? `url(#${uid}-emb)` : paused ? "var(--ink-soft)" : "var(--accent)")}
            {const dotCol = $derived(paused ? "var(--ink-soft)" : "var(--accent)")}
            {const dotR = $derived(isRunning ? 3.8 : 3.2)}
            <path
                d={timerG.arc}
                fill="none"
                stroke={col}
                stroke-opacity={isRunning ? 1 : paused ? 0.55 : 0.36}
                stroke-width="3.3"
                stroke-linecap="round"
            />
            <circle
                cx={timerG.tip[0]}
                cy={timerG.tip[1]}
                r={dotR * 2.4}
                fill={dotCol}
                opacity="0.34"
                filter="url(#{uid}-bloom)"
            />
            <circle cx={timerG.tip[0]} cy={timerG.tip[1]} r={dotR} fill={dotCol} />
            <circle cx={timerG.tip[0]} cy={timerG.tip[1]} r={dotR * 0.44} fill="var(--accent-ink)" />
        {:else if props.kind === "stopwatch" && swG}
            {#each swG.segments as seg, i (i)}
                <path
                    d={seg.arc}
                    fill="none"
                    stroke={seg.best ? "var(--accent)" : "var(--ink)"}
                    stroke-opacity={seg.best ? 0.82 : props.isDay ? 0.22 : 0.26}
                    stroke-width="3.5"
                    stroke-linecap="round"
                />
            {/each}
            {#if swG.liveArc}
                <path d={swG.liveArc} fill="none" stroke="var(--accent)" stroke-width="3.5" stroke-linecap="round" />
            {/if}
            {#if swG.tip}
                <circle
                    cx={swG.tip[0]}
                    cy={swG.tip[1]}
                    r="8.6"
                    fill="var(--accent)"
                    opacity="0.34"
                    filter="url(#{uid}-bloom)"
                />
                <circle cx={swG.tip[0]} cy={swG.tip[1]} r="3.6" fill="var(--accent)" />
                <circle cx={swG.tip[0]} cy={swG.tip[1]} r="1.6" fill="var(--accent-ink)" />
            {/if}
        {/if}
    </svg>

    <div class="core">
        {#if isRunning}
            <Pressable class="soft-orb" aria-label={props.ariaLabel} onclick={props.ontoggle}>
                <Icon name="pause" size={15} />
            </Pressable>
        {:else}
            <Button variant="lit" size={38} aria-label={props.ariaLabel} onclick={props.ontoggle}>
                <Icon name="play" size={15} />
            </Button>
        {/if}
    </div>
</DialHalo>

<style>
    .dial-svg {
        position: relative;
        z-index: 1;
        overflow: visible;
    }

    .core {
        position: relative;
        z-index: 2;
        display: grid;
        place-items: center;
        pointer-events: auto;
    }

    :global(.pressable.soft-orb) {
        width: 38px;
        height: 38px;
        display: grid;
        place-items: center;
        border-radius: 999px;
        cursor: pointer;
        background: color-mix(in oklab, var(--accent) 17%, var(--item));
        color: var(--accent);
        box-shadow: inset 0 1px 0 color-mix(in oklab, var(--accent) 28%, transparent);
        transition: background-color 140ms var(--ease-fold);
    }

    @media (hover: hover) {
        :global(.pressable.soft-orb:hover) {
            background: color-mix(in oklab, var(--accent) 24%, var(--item));
        }
    }

    @media (prefers-reduced-motion: reduce) {
        :global(.pressable.soft-orb) {
            transition: var(--still);
        }
    }

    :global(:root[data-calm="true"]) :global(.pressable.soft-orb) {
        transition: var(--still);
    }
</style>
