<script lang="ts">
    import Pressable from "./primitives/Pressable.svelte";
    import type { SolarSummary } from "../modules/clock.ts";
    import { CREST_FULL_ARC, CREST_H, CREST_STAR, CREST_W, crestGeometry } from "../modules/home.ts";
    import type { ClockFace as ClockFaceMode } from "../settings.ts";
    import ClockFace from "./ClockFace.svelte";
    import DialHalo from "./DialHalo.svelte";
    import GlowFilters from "./GlowFilters.svelte";

    type Props = {
        time: { main: string; suffix: string; h: number; m: number; s: number; hours: number };
        dateText: string;
        solar: SolarSummary | null;
        face: ClockFaceMode;
        isDay: boolean;
        ontoggleface: () => void;
    };
    let { time, dateText, solar, face, isDay, ontoggleface }: Props = $props();

    const uid = $props.id();
    const g = $derived(solar ? crestGeometry(time.hours, solar.riseH, solar.setH) : null);
    const night = $derived(g?.night ?? false);
    const col = $derived(night ? "var(--lunar)" : "var(--accent)");
    const starPt = $derived(g?.star ?? CREST_STAR);
    const starPath = $derived(
        `M${starPt[0]} ${starPt[1] - 4.2}Q${starPt[0]} ${starPt[1]} ${starPt[0] + 4.2} ${starPt[1]}Q${starPt[0]} ${starPt[1]} ${starPt[0]} ${starPt[1] + 4.2}Q${starPt[0]} ${starPt[1]} ${starPt[0] - 4.2} ${starPt[1]}Q${starPt[0]} ${starPt[1]} ${starPt[0]} ${starPt[1] - 4.2}Z`,
    );
    const analog = $derived(face === "analog");
</script>

<div class="center">
    <svg class="crest" width={CREST_W} height={CREST_H} viewBox="0 0 {CREST_W} {CREST_H}" aria-hidden="true">
        {#if g}
            <defs>
                <GlowFilters {uid} />
                <linearGradient id="{uid}-g" x1="0" x2="1">
                    <stop offset="0" stop-color={col} stop-opacity="0.26" />
                    <stop offset="1" stop-color={col} />
                </linearGradient>
                <radialGradient id="{uid}-glow" cx="0.5" cy="0.08" r="0.72">
                    <stop offset="0" stop-color={col} stop-opacity={isDay ? 0.07 : 0.09} />
                    <stop offset="1" stop-color={col} stop-opacity="0" />
                </radialGradient>
            </defs>
            <ellipse cx={CREST_W / 2} cy="44" rx="84" ry="38" fill="url(#{uid}-glow)" />
        {/if}
        <path
            d={g?.fullArc ?? CREST_FULL_ARC}
            fill="none"
            stroke="var(--ink-muted)"
            stroke-opacity="0.26"
            stroke-width="1.3"
            stroke-dasharray="2 4.5"
            stroke-linecap="round"
        />
        {#if g}
            <path d={g.litArc} fill="none" stroke="url(#{uid}-g)" stroke-width="2" stroke-linecap="round" />
        {/if}
        <path d={starPath} fill={g ? col : "var(--ink-muted)"} opacity={g ? 0.78 : 0.4} />
        {#if g}
            <circle cx={g.now[0]} cy={g.now[1]} r="10.1" fill={col} opacity="0.34" filter="url(#{uid}-bloom)" />
            <circle cx={g.now[0]} cy={g.now[1]} r="4.2" fill={col} />
            <circle cx={g.now[0]} cy={g.now[1]} r="1.85" fill="var(--accent-ink)" />
        {/if}
    </svg>

    <Pressable
        class={["c-stack", analog && "analog"]}
        aria-label={analog ? "Switch to digital clock" : "Switch to analog clock"}
        onclick={ontoggleface}
    >
        {#if analog}
            <DialHalo color={col} pct="22%" dayPct="15%">
                <ClockFace size={78} h={time.h} m={time.m} s={time.s} numerals={true} />
            </DialHalo>
            <span class="c-date">{dateText}</span>
        {:else}
            <span class="display c-num">
                {#if time.suffix}
                    <span class="sub ghost" aria-hidden="true">{time.suffix}</span>
                {/if}
                {time.main}
                {#if time.suffix}
                    <span class="sub">{time.suffix}</span>
                {/if}
            </span>
            <span class="c-date">{dateText}</span>
            {#if solar}
                <span class="c-solar">{solar.event} in {solar.countdown}</span>
            {/if}
        {/if}
    </Pressable>
</div>

<style>
    .center {
        position: relative;
        height: 138px;
        display: flex;
        flex-direction: column;
        align-items: center;
        justify-content: center;
    }

    .crest {
        position: absolute;
        inset: 0;
        overflow: visible;
        pointer-events: none;
    }

    :global(.pressable.c-stack) {
        position: relative;
        z-index: 1;
        margin-top: 12px;
        display: flex;
        flex-direction: column;
        align-items: center;
        gap: 4px;
        cursor: pointer;
        border-radius: var(--r-row);
        padding: 4px 8px;
    }

    :global(.pressable.c-stack.analog) {
        margin-top: 2px;
        gap: 4px;
    }

    .c-num {
        font-size: var(--t-hero);
        word-spacing: -0.2em;
        font-weight: 450;
        white-space: nowrap;
        color: var(--ink);
    }

    .c-num .sub {
        font-size: var(--t-md);
        font-weight: 400;
        color: var(--ink-muted);
        margin-left: 4px;
        letter-spacing: 0;
    }

    .c-num .sub.ghost {
        visibility: hidden;
        margin: 0 4px 0 0;
    }

    .c-date {
        font: 500 var(--t-sm)/1.15 var(--font-display);
        color: var(--ink);
        letter-spacing: 0;
        white-space: nowrap;
    }

    .c-solar {
        font: 400 var(--t-xs)/1 var(--font-sans);
        font-variant-numeric: tabular-nums;
        color: var(--ink-muted);
        white-space: nowrap;
    }
</style>
