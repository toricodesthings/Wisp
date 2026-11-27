<script lang="ts">
    import { stopwatch } from "../modules/stopwatch.svelte.ts";
    import { timer } from "../modules/timer.svelte.ts";
    import { weather } from "../modules/weather.svelte.ts";
    import type { Page } from "../island/Shelf.svelte";
    import Shelf from "../island/Shelf.svelte";
    import { settings } from "../settings.svelte.ts";
    import { now } from "../tick.svelte.ts";
    import { clockText, parts, zoneLabel } from "../time.ts";
    import Anchor from "../ui/Anchor.svelte";
    import Button from "../ui/primitives/Button.svelte";
    import Segmented from "../ui/primitives/Segmented.svelte";
    import Icon from "../ui/Icon.svelte";
    import type { IconName } from "../ui/icons.ts";
    import Widget from "../ui/Widget.svelte";

    export type ClockTool = "clock" | "timer" | "stopwatch";

    type Props = {
        tool: ClockTool;
        ontool: (tool: ClockTool) => void;
        onnavigate: (page: Page) => void;
        onlook?: (x: number | null, y?: number) => void;
        onblink?: () => void;
    };
    let { tool, ontool, onnavigate, onlook, onblink }: Props = $props();

    const layout = $derived(settings.layout);
    const tickSec = $derived(now("second"));
    const nowSecMs = $derived(tickSec.getTime());

    // Browser frame loop with no element to attach to; runs only while Stopwatch is shown and running.
    let rafNow = $state(Date.now());
    $effect(() => {
        if (tool !== "stopwatch" || !stopwatch.running) return;
        let id = 0;
        const loop = () => {
            rafNow = Date.now();
            id = requestAnimationFrame(loop);
        };
        id = requestAnimationFrame(loop);
        return () => cancelAnimationFrame(id);
    });

    const swNow = $derived(tool === "stopwatch" && stopwatch.running ? rafNow : nowSecMs);

    const timeParts = $derived(parts(tickSec));
    const zone = $derived(zoneLabel());
    const sunInfo = $derived(weather.sun(tickSec));

    const timerStatus = $derived(timer.status(nowSecMs));
    const timerRunning = $derived(timerStatus === "running");
    const timerLeftText = $derived(clockText(timer.left(nowSecMs)).main);
    const timerEnd = $derived(parts(new Date(timer.endsAt(nowSecMs))));
    const timerPct = $derived(timer.progress(nowSecMs) * 100);
    const timerMinutes = $derived(Math.max(1, Math.round(timer.state.durationMs / 60_000)));

    const swText = $derived(clockText(stopwatch.elapsed(swNow), { centis: true }));
    const swCurrentLap = $derived(clockText(stopwatch.currentLap(swNow), { centis: true }));
    const swBest = $derived(stopwatch.best());
    const lastLap = $derived(stopwatch.laps[0] !== undefined ? clockText(stopwatch.laps[0], { centis: true }) : null);
    const lastLapIsBest = $derived(stopwatch.laps.length > 0 && swBest !== null && stopwatch.laps[0] === swBest);

    const orbSize = $derived(layout === "horizon" ? 40 : 38);
    const orbIcon = $derived(layout === "horizon" ? 19 : 18);

    const TOOLS: { id: ClockTool; label: string; icon: IconName }[] = [
        { id: "clock", label: "Clock", icon: "clock" },
        { id: "timer", label: "Timer", icon: "timer" },
        { id: "stopwatch", label: "Stopwatch", icon: "stopwatch" },
    ];

    function recordLap() {
        stopwatch.lap();
        onblink?.();
    }
</script>

{#snippet horizonPrimary(iconName: IconName, label: string, onclick: () => void)}
    <Button variant="lit" size="md" {onclick}>
        <Icon name={iconName} size={15} />
        {label}
    </Button>
{/snippet}

{#snippet toolSwitcher()}
    <div class="switch">
        <Segmented
            items={TOOLS.map((t) => ({
                ...t,
                running: (t.id === "timer" && timerRunning) || (t.id === "stopwatch" && stopwatch.running),
            }))}
            value={tool}
            label="Clock tools"
            size="md"
            onchange={ontool}
        />
    </div>
{/snippet}

{#snippet presetChips()}
    {#if timer.hasUndo}
        <span class="undo-line">
            <span>Timer reset ·</span>
            <button type="button" class="undo-btn" onclick={() => timer.undo()}>Undo</button>
        </span>
    {:else}
        <span class="chips">
            {#each [5, 15, 25] as m (m)}
                <Button size="chip" selected={timer.preset === m} onclick={() => timer.setPreset(m)}>
                    {m} min
                </Button>
            {/each}
        </span>
    {/if}
{/snippet}

{#if tool === "clock"}
    <Shelf {layout} page="clock" {onnavigate} {onlook} bottom={toolSwitcher}>
        {#snippet left()}
            {#if sunInfo}
                <Widget side="l" {layout} figure={sunInfo.sunrise.main} unit={sunInfo.sunrise.suffix}>
                    {#snippet lead()}
                        <div class="orb" style:width="{orbSize}px" style:height="{orbSize}px">
                            <Icon name="sun" size={orbIcon} />
                        </div>
                    {/snippet}
                    {#snippet line()}
                        {sunInfo.sunrise.line}
                    {/snippet}
                </Widget>
            {/if}
        {/snippet}

        {#snippet anchor()}
            <Anchor main={timeParts.main} seconds=":{timeParts.seconds}" suffix={timeParts.suffix} />
        {/snippet}

        {#snippet under()}
            <div class="micro">{zone}</div>
        {/snippet}

        {#snippet right()}
            {#if sunInfo}
                <Widget side="r" {layout} figure={sunInfo.sunset.main} unit={sunInfo.sunset.suffix}>
                    {#snippet lead()}
                        <div class="orb" style:width="{orbSize}px" style:height="{orbSize}px">
                            <Icon name="moon" size={orbIcon} />
                        </div>
                    {/snippet}
                    {#snippet line()}
                        {sunInfo.sunset.line}
                    {/snippet}
                </Widget>
            {/if}
        {/snippet}
    </Shelf>
{:else if tool === "timer"}
    <Shelf {layout} page="clock" {onnavigate} {onlook} bottom={toolSwitcher}>
        {#snippet left()}
            {#if layout === "horizon"}
                <Widget side="l" {layout} figure={timerEnd.main} unit={timerEnd.suffix}>
                    {#snippet lead()}
                        <div class="orb accent-orb" style:width="{orbSize}px" style:height="{orbSize}px">
                            <Icon name="timer" size={orbIcon} />
                        </div>
                    {/snippet}
                    {#snippet line()}
                        {#if timerStatus === "ready"}
                            Ends · if you start now
                        {:else if timerStatus === "paused"}
                            Paused · of a {timerMinutes} min timer
                        {:else}
                            Ends · of a {timerMinutes} min timer
                        {/if}
                    {/snippet}
                </Widget>
            {/if}
        {/snippet}

        {#snippet anchor()}
            <Anchor main={timerLeftText} tone={timerRunning ? "accent" : "ink"} />
        {/snippet}

        {#snippet under()}
            <div class={["bar", layout]} aria-hidden="true">
                <i style:width="{timerPct}%"></i>
            </div>
            {#if layout === "vertical"}
                <div class="v-meta">
                    {#if timerStatus === "ready"}
                        Ends {timerEnd.main}{timerEnd.suffix ? ` ${timerEnd.suffix}` : ""} · if you start now
                    {:else if timerStatus === "paused"}
                        Paused · {timerMinutes} min timer
                    {:else}
                        Ends {timerEnd.main}{timerEnd.suffix ? ` ${timerEnd.suffix}` : ""} · {timerMinutes} min timer
                    {/if}
                </div>
            {/if}
        {/snippet}

        {#snippet right()}
            {#if layout === "horizon"}
                <Widget side="r" {layout}>
                    {#snippet top()}
                        <div class="controls">
                            {@render horizonPrimary(
                                timerRunning ? "pause" : "play",
                                timerRunning ? "Pause" : timerStatus === "paused" ? "Resume" : "Start",
                                () => timer.toggle(),
                            )}
                            <Button size="md" aria-label="Add 5 minutes" onclick={() => timer.add5()}>+5</Button>
                            <Button
                                size={40}
                                aria-label="Reset"
                                disabled={timerStatus === "ready"}
                                onclick={() => timer.reset()}
                            >
                                <Icon name="reset" size={16} />
                            </Button>
                        </div>
                    {/snippet}
                    {#snippet line()}
                        {@render presetChips()}
                    {/snippet}
                </Widget>
            {/if}
        {/snippet}

        {#snippet body()}
            {#if layout === "vertical"}
                <div class="v-controls">
                    <Button
                        size={44}
                        aria-label="Reset"
                        disabled={timerStatus === "ready"}
                        onclick={() => timer.reset()}
                    >
                        <Icon name="reset" size={18} />
                    </Button>
                    <Button
                        variant="lit"
                        size={58}
                        aria-label={timerRunning ? "Pause" : timerStatus === "paused" ? "Resume" : "Start"}
                        onclick={() => timer.toggle()}
                    >
                        <Icon name={timerRunning ? "pause" : "play"} size={22} />
                    </Button>
                    <Button size={44} aria-label="Add 5 minutes" onclick={() => timer.add5()}>+5</Button>
                </div>
                <div class="v-chips">{@render presetChips()}</div>
            {/if}
        {/snippet}
    </Shelf>
{:else}
    <Shelf {layout} page="clock" {onnavigate} {onlook} bottom={toolSwitcher}>
        {#snippet left()}
            {#if layout === "horizon" && lastLap}
                <Widget side="l" {layout} figure={lastLap.main} unit={lastLap.centis}>
                    {#snippet lead()}
                        <div class="orb" style:width="{orbSize}px" style:height="{orbSize}px">
                            <Icon name="flag" size={orbIcon} />
                        </div>
                    {/snippet}
                    {#snippet line()}
                        Lap {stopwatch.laps.length}{lastLapIsBest ? " · your best so far" : ""}
                    {/snippet}
                </Widget>
            {/if}
        {/snippet}

        {#snippet anchor()}
            <Anchor main={swText.main} suffix={swText.centis} suffixSize={layout === "horizon" ? "24px" : "26px"} />
        {/snippet}

        {#snippet under()}
            <div class="v-meta">
                Lap {stopwatch.laps.length + 1} · {swCurrentLap.main}{swCurrentLap.centis}
            </div>
        {/snippet}

        {#snippet right()}
            {#if layout === "horizon"}
                <Widget side="r" {layout}>
                    {#snippet top()}
                        <div class="controls">
                            {@render horizonPrimary(
                                stopwatch.running ? "pause" : "play",
                                stopwatch.running ? "Pause" : "Start",
                                () => stopwatch.toggle(),
                            )}
                            {#if stopwatch.running}
                                <Button size="md" onclick={recordLap}>
                                    <Icon name="flag" size={15} />
                                    Lap
                                </Button>
                            {:else}
                                <Button
                                    size={40}
                                    aria-label="Reset"
                                    disabled={stopwatch.elapsed(swNow) === 0 && stopwatch.laps.length === 0}
                                    onclick={() => stopwatch.reset()}
                                >
                                    <Icon name="reset" size={16} />
                                </Button>
                            {/if}
                        </div>
                    {/snippet}
                    {#snippet line()}
                        {#if stopwatch.hasUndo}
                            <span class="undo-line">
                                <span>Stopwatch reset ·</span>
                                <button type="button" class="undo-btn" onclick={() => stopwatch.undo()}>Undo</button>
                            </span>
                        {:else if stopwatch.laps.length > 0}
                            {stopwatch.laps.length} {stopwatch.laps.length === 1 ? "lap" : "laps"} · kept until reset
                        {:else}
                            Ready
                        {/if}
                    {/snippet}
                </Widget>
            {/if}
        {/snippet}

        {#snippet body()}
            {#if layout === "vertical"}
                <div class="v-controls">
                    <Button
                        size={44}
                        aria-label="Reset"
                        disabled={stopwatch.elapsed(swNow) === 0 && stopwatch.laps.length === 0}
                        onclick={() => stopwatch.reset()}
                    >
                        <Icon name="reset" size={18} />
                    </Button>
                    <Button
                        variant="lit"
                        size={58}
                        aria-label={stopwatch.running ? "Pause" : "Start"}
                        onclick={() => stopwatch.toggle()}
                    >
                        <Icon name={stopwatch.running ? "pause" : "play"} size={22} />
                    </Button>
                    <Button size={44} aria-label="Lap" disabled={!stopwatch.running} onclick={recordLap}>
                        <Icon name="flag" size={18} />
                    </Button>
                </div>
                {#if stopwatch.hasUndo}
                    <div class="v-chips">
                        <span class="undo-line">
                            <span>Stopwatch reset ·</span>
                            <button type="button" class="undo-btn" onclick={() => stopwatch.undo()}>Undo</button>
                        </span>
                    </div>
                {:else if stopwatch.laps.length > 0}
                    <div class="laps">
                        {#each stopwatch.laps as lapMs, i (i)}
                            {@const lt = clockText(lapMs, { centis: true })}
                            <div class="row lap-row">
                                <span class="lap-num">Lap {stopwatch.laps.length - i}</span>
                                <span>{lt.main}{lt.centis}</span>
                            </div>
                        {/each}
                    </div>
                {/if}
            {/if}
        {/snippet}
    </Shelf>
{/if}

<style>
    .accent-orb {
        color: var(--accent);
        background: var(--accent-soft);
    }

    .bar {
        width: 180px;
        position: relative;
        height: 3px;
        border-radius: 3px;
        background: var(--track);
        overflow: hidden;
    }

    .bar.horizon {
        width: 150px;
    }

    .bar i {
        position: absolute;
        inset: 0 auto 0 0;
        border-radius: 3px;
        background: var(--accent);
        box-shadow: 0 0 8px color-mix(in oklab, var(--accent) 60%, transparent);
    }

    .controls {
        display: flex;
        gap: 8px;
        align-items: center;
    }

    .chips {
        display: inline-flex;
        gap: 6px;
        align-items: center;
    }

    .undo-line {
        display: inline-flex;
        align-items: center;
        gap: 6px;
        font-size: 12.5px;
        color: var(--ink-soft);
    }

    .undo-btn {
        color: var(--accent);
        font-weight: 500;
        cursor: pointer;
    }

    .v-meta {
        font-size: 12.5px;
        color: var(--ink-soft);
        font-variant-numeric: tabular-nums;
    }

    .v-controls {
        display: flex;
        align-items: center;
        justify-content: center;
        gap: 14px;
        margin-top: 22px;
    }

    .v-chips {
        display: flex;
        justify-content: center;
        margin-top: 14px;
    }

    .laps {
        width: 100%;
        margin-top: 16px;
        padding: 0 8px;
        font-size: 13px;
        font-variant-numeric: tabular-nums;
    }

    .lap-row {
        padding: 6px 10px;
        justify-content: space-between;
    }

    .lap-num {
        color: var(--ink-muted);
    }

    .switch {
        display: flex;
        justify-content: center;
        align-items: center;
    }
</style>
