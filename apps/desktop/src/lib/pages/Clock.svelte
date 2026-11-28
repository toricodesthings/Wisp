<script lang="ts">
    import { MediaQuery } from "svelte/reactivity";
    import { solarSummary, type RibbonSegment } from "../modules/clock.ts";
    import { stopwatch } from "../modules/stopwatch.svelte.ts";
    import { PRESETS, isPreset } from "../modules/timer.ts";
    import { timer } from "../modules/timer.svelte.ts";
    import { weather } from "../modules/weather.svelte.ts";
    import type { Page } from "../island/Shelf.svelte";
    import Shelf from "../island/Shelf.svelte";
    import { holdFocus } from "../platform/window.ts";
    import { settings } from "../settings.svelte.ts";
    import { now } from "../tick.svelte.ts";
    import { clockDate, clockText, duration, parts, zoneLabel } from "../time.ts";
    import Anchor from "../ui/Anchor.svelte";
    import ClockFace from "../ui/ClockFace.svelte";
    import EmberFuse from "../ui/EmberFuse.svelte";
    import Icon from "../ui/Icon.svelte";
    import type { IconName } from "../ui/icons.ts";
    import Button from "../ui/primitives/Button.svelte";
    import Segmented from "../ui/primitives/Segmented.svelte";
    import SkyDome from "../ui/SkyDome.svelte";
    import SplitRibbon from "../ui/SplitRibbon.svelte";
    import Widget from "../ui/Widget.svelte";

    export type ClockTool = "clock" | "timer" | "stopwatch";

    type Props = {
        tool: ClockTool;
        ontool: (tool: ClockTool) => void;
        onnavigate: (page: Page) => void;
        onopenlocation: () => void;
        onlook?: (x: number | null, y?: number) => void;
        onblink?: () => void;
    };
    let { tool, ontool, onnavigate, onopenlocation, onlook, onblink }: Props = $props();

    const light = new MediaQuery("(prefers-color-scheme: light)");
    const isDay = $derived(light.current);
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

    const timeParts = $derived(parts(tickSec, undefined, settings.clockFormat));
    const dateHero = $derived(clockDate(tickSec));
    const zone = $derived(zoneLabel());
    const sunInfo = $derived(weather.sun(tickSec));
    const analog = $derived(settings.clockFace === "analog");
    const hours = $derived(tickSec.getHours() + tickSec.getMinutes() / 60 + tickSec.getSeconds() / 3600);
    const city = $derived(
        settings.place
            ? settings.place.name.split(",")[0].trim()
            : (Intl.DateTimeFormat().resolvedOptions().timeZone.split("/").pop() ?? "").replaceAll("_", " "),
    );
    const solar = $derived(
        weather.hasLocation && weather.data?.daily
            ? solarSummary(weather.data.daily, tickSec, city, undefined, settings.clockFormat)
            : null,
    );

    const timerStatus = $derived(timer.status(nowSecMs));
    const timerRunning = $derived(timerStatus === "running");
    const timerUnstarted = $derived(timerStatus === "ready");
    const timerTotalMs = $derived(timer.state.durationMs);
    const timerLeftMs = $derived(timer.left(nowSecMs));
    const timerSpentMs = $derived(Math.max(0, timerTotalMs - timerLeftMs));
    const timerLeftText = $derived(clockText(timerLeftMs).main);
    const timerEnd = $derived(parts(new Date(timer.endsAt(nowSecMs)), undefined, settings.clockFormat));
    const timerEndText = $derived(timerEnd.suffix ? `${timerEnd.main} ${timerEnd.suffix}` : timerEnd.main);
    const timerPct = $derived(timer.progress(nowSecMs) * 100);
    const timerDurLabel = $derived(duration(timerTotalMs));
    const timerMinutes = $derived(Math.max(1, Math.round(timerTotalMs / 60_000)));
    const timerStartMin = $derived.by(() => {
        const d = new Date(timerUnstarted ? nowSecMs : timer.endsAt(nowSecMs) - timerTotalMs);
        return d.getHours() * 60 + d.getMinutes() + d.getSeconds() / 60;
    });

    let editing = $state(false);
    let editH = $state(0);
    let editM = $state(25);
    let editS = $state(0);
    let editShowH = $state(false);
    let editIdx = $state(0);
    let editFresh = $state(true);
    let editBeforeMs = 25 * 60_000;

    const editActive = $derived(editing && timerUnstarted && tool === "timer");

    function loadEditFields(ms: number) {
        const totalSec = Math.round(ms / 1000);
        editH = Math.floor(totalSec / 3600);
        editM = Math.floor((totalSec % 3600) / 60);
        editS = totalSec % 60;
        editShowH = editH > 0;
    }

    function startEdit() {
        if (!timerUnstarted) return;
        editBeforeMs = timerTotalMs;
        loadEditFields(timerTotalMs);
        editIdx = 0;
        editFresh = true;
        editing = true;
        holdFocus(true);
    }

    function syncEditToTimer() {
        const ms = ((editShowH ? editH : 0) * 3600 + editM * 60 + editS) * 1000;
        if (ms >= 1000) timer.setDuration(ms);
    }

    function cancelEdit() {
        editing = false;
        holdFocus(false);
        timer.setDuration(editBeforeMs);
    }

    function commitEdit(andStart: boolean) {
        const ms = ((editShowH ? editH : 0) * 3600 + editM * 60 + editS) * 1000;
        timer.setDuration(Math.max(1000, ms));
        editing = false;
        holdFocus(false);
        if (andStart) timer.start();
    }

    function onFuseChange(ms: number) {
        timer.setDuration(ms);
        if (editing) loadEditFields(ms);
    }

    function focusOnMount(el: HTMLElement) {
        holdFocus(true);
        el.focus();
        return () => holdFocus(false);
    }

    function pad2(n: number): string {
        return String(n).padStart(2, "0");
    }

    function onEditKeyDown(e: KeyboardEvent) {
        const segCount = editShowH ? 3 : 2;
        if (e.key === "Escape") {
            e.preventDefault();
            e.stopPropagation();
            cancelEdit();
            return;
        }
        if (e.key === "Enter") {
            e.preventDefault();
            e.stopPropagation();
            commitEdit(true);
            return;
        }
        if (e.key === "Tab") {
            e.preventDefault();
            e.stopPropagation();
            editIdx = (editIdx + (e.shiftKey ? segCount - 1 : 1)) % segCount;
            editFresh = true;
            return;
        }
        if (e.key === ":") {
            e.preventDefault();
            e.stopPropagation();
            if (!editShowH && editIdx === 1) {
                editH = Math.min(3, editM);
                editM = Math.min(59, editS);
                editS = 0;
                editShowH = true;
                editIdx = 2;
            } else {
                editIdx = Math.min(segCount - 1, editIdx + 1);
            }
            editFresh = true;
            syncEditToTimer();
            return;
        }
        if (e.key === "ArrowRight") {
            e.preventDefault();
            e.stopPropagation();
            editIdx = Math.min(segCount - 1, editIdx + 1);
            editFresh = true;
            return;
        }
        if (e.key === "ArrowLeft") {
            e.preventDefault();
            e.stopPropagation();
            editIdx = Math.max(0, editIdx - 1);
            editFresh = true;
            return;
        }
        if (e.key === "ArrowUp" || e.key === "ArrowDown") {
            e.preventDefault();
            e.stopPropagation();
            const delta = e.key === "ArrowUp" ? 1 : -1;
            const kind = editShowH ? editIdx : editIdx + 1;
            if (kind === 0) editH = Math.max(0, Math.min(3, editH + delta));
            else if (kind === 1) editM = (editM + delta + 60) % 60;
            else editS = (editS + delta + 60) % 60;
            editFresh = true;
            syncEditToTimer();
            return;
        }
        if (e.key === "Backspace") {
            e.preventDefault();
            e.stopPropagation();
            const kind = editShowH ? editIdx : editIdx + 1;
            if (kind === 0) editH = 0;
            else if (kind === 1) editM = 0;
            else editS = 0;
            editFresh = true;
            syncEditToTimer();
            return;
        }
        if (/^[0-9]$/.test(e.key)) {
            e.preventDefault();
            e.stopPropagation();
            const d = Number(e.key);
            const kind = editShowH ? editIdx : editIdx + 1;
            if (kind === 0) {
                editH = Math.min(3, editFresh ? d : editH * 10 + d);
            } else if (kind === 1) {
                const next = editFresh ? d : (editM % 10) * 10 + d;
                editM = Math.min(editShowH ? 59 : 99, next);
            } else {
                const next = editFresh ? d : (editS % 10) * 10 + d;
                editS = Math.min(59, next);
            }
            editFresh = false;
            syncEditToTimer();
        }
    }

    const swElapsedMs = $derived(stopwatch.elapsed(swNow));
    const swCurrentLapMs = $derived(stopwatch.currentLap(swNow));
    const swCanReset = $derived(swElapsedMs > 0 || stopwatch.laps.length > 0);
    const swChronoLaps = $derived([...stopwatch.laps].reverse());
    const swText = $derived(clockText(swElapsedMs, { centis: true }));
    const swCurrentLap = $derived(clockText(swCurrentLapMs, { centis: true }));
    const swBest = $derived(stopwatch.best());
    const swBestText = $derived(swBest !== null ? clockText(swBest, { centis: true }) : null);
    const lastLap = $derived(stopwatch.laps[0] !== undefined ? clockText(stopwatch.laps[0], { centis: true }) : null);

    let scrubbedLap = $state<RibbonSegment | null>(null);
    const swScrubText = $derived.by(() => {
        if (!scrubbedLap) return null;
        const t = clockText(scrubbedLap.ms, { centis: true });
        return `Lap ${scrubbedLap.lapNumber} · ${t.main}${t.centis}${scrubbedLap.best ? " · Best" : ""}`;
    });
    const swSubtitle = $derived(
        swScrubText ??
            (stopwatch.laps.length === 0
                ? swElapsedMs === 0
                    ? "Ready"
                    : "Lap 1"
                : `Lap ${stopwatch.laps.length + 1} · ${swCurrentLap.main}${swCurrentLap.centis}`),
    );

    const orbSize = 38;
    const orbIcon = 18;

    const TOOLS: { id: ClockTool; label: string; icon: IconName }[] = [
        { id: "clock", label: "Clock", icon: "clock" },
        { id: "timer", label: "Timer", icon: "timer" },
        { id: "stopwatch", label: "Stopwatch", icon: "stopwatch" },
    ];

    function selectTool(next: ClockTool) {
        if (editing) {
            editing = false;
            holdFocus(false);
        }
        scrubbedLap = null;
        ontool(next);
    }

    function recordLap() {
        stopwatch.lap();
        onblink?.();
    }
</script>

{#snippet toolSwitcher()}
    <div class={["switch", layout === "horizon" && "horizon-switch"]}>
        <Segmented
            items={TOOLS.map((t) => ({
                ...t,
                running: (t.id === "timer" && timerRunning) || (t.id === "stopwatch" && stopwatch.running),
            }))}
            value={tool}
            label="Clock tools"
            size="md"
            onchange={selectTool}
        />
    </div>
{/snippet}

{#snippet undoLine(what: string, onundo: () => void)}
    <span class="undo-line">
        <span>{what} reset ·</span>
        <button type="button" class="undo-btn" onclick={onundo}>Undo</button>
    </span>
{/snippet}

{#snippet timerPresetChips(withCustom: boolean)}
    {#if timer.hasUndo}
        {@render undoLine("Timer", () => timer.undo())}
    {:else}
        <span class="chips">
            {#each PRESETS as m (m)}
                <Button
                    size="chip"
                    selected={!editActive && isPreset(timerTotalMs) === m}
                    onclick={() => {
                        if (editing) {
                            editing = false;
                            holdFocus(false);
                        }
                        timer.setPreset(m);
                    }}
                >
                    {m} min
                </Button>
            {/each}
            {#if withCustom}
                <Button
                    size="chip"
                    selected={editActive || isPreset(timerTotalMs) === null}
                    onclick={() => {
                        if (!timerUnstarted) timer.reset();
                        startEdit();
                    }}
                >
                    Custom
                </Button>
            {/if}
        </span>
    {/if}
{/snippet}

{#if layout === "horizon"}
    <Shelf layout="horizon" page="clock" wide {onnavigate} {onlook} bottom={toolSwitcher}>
        {#snippet body()}
            {#if tool === "clock"}
                <div class={["stage clock-stage", solar?.night && "is-night"]}>
                    <SkyDome
                        {hours}
                        riseH={solar?.riseH ?? null}
                        setH={solar?.setH ?? null}
                        riseLabel={solar?.riseLabel}
                        setLabel={solar?.setLabel}
                        {isDay}
                    />
                    <button
                        type="button"
                        class={["readout", analog && "analog"]}
                        aria-label={analog ? "Switch to digital clock" : "Switch to analog clock"}
                        onclick={() => (settings.clockFace = analog ? "digital" : "analog")}
                    >
                        {#if analog}
                            <ClockFace
                                size={102}
                                h={tickSec.getHours()}
                                m={tickSec.getMinutes()}
                                s={tickSec.getSeconds()}
                            />
                        {:else}
                            <span class="display t">
                                {timeParts.main}<small>:{timeParts.seconds}</small>{#if timeParts.suffix}<span
                                        class="sub">{timeParts.suffix}</span
                                    >{/if}
                            </span>
                            <span class="date-hero">{dateHero}</span>
                        {/if}
                    </button>
                    <div class={["clock-below", analog && "analog-below"]}>
                        {#if analog}
                            <span class="date-hero">{dateHero}</span>
                        {/if}
                        <span class="meta-line">
                            {#if solar}
                                <span class="meta-city">{solar.city}</span><span class="meta-sep">·</span>{solar.event}
                                in <span class="meta-dur">{solar.countdown}</span>
                            {:else}
                                Location off ·
                                <button type="button" class="loc-link" onclick={onopenlocation}>Set a place</button>
                                for sunrise &amp; sunset
                            {/if}
                        </span>
                    </div>
                </div>
            {:else if tool === "timer"}
                <div class="stage">
                    <div class="upper">
                        <div class="hero-block">
                            {#if editActive}
                                <!-- svelte-ignore a11y_no_noninteractive_tabindex, a11y_no_noninteractive_element_interactions -->
                                <div
                                    class="display t edit-digits"
                                    role="group"
                                    aria-label="Custom timer duration"
                                    tabindex="0"
                                    onkeydown={onEditKeyDown}
                                    onblur={() => commitEdit(false)}
                                    {@attach focusOnMount}
                                >
                                    {#if editShowH}
                                        <button
                                            type="button"
                                            tabindex="-1"
                                            class={["seg-digit", editIdx === 0 && "active"]}
                                            onmousedown={(e) => e.preventDefault()}
                                            onclick={() => {
                                                editIdx = 0;
                                                editFresh = true;
                                            }}>{editH}</button
                                        ><span class="edit-colon">:</span>
                                    {/if}
                                    <button
                                        type="button"
                                        tabindex="-1"
                                        class={["seg-digit", editIdx === (editShowH ? 1 : 0) && "active"]}
                                        onmousedown={(e) => e.preventDefault()}
                                        onclick={() => {
                                            editIdx = editShowH ? 1 : 0;
                                            editFresh = true;
                                        }}>{pad2(editM)}</button
                                    ><span class="edit-colon">:</span>
                                    <button
                                        type="button"
                                        tabindex="-1"
                                        class={["seg-digit", editIdx === (editShowH ? 2 : 1) && "active"]}
                                        onmousedown={(e) => e.preventDefault()}
                                        onclick={() => {
                                            editIdx = editShowH ? 2 : 1;
                                            editFresh = true;
                                        }}>{pad2(editS)}</button
                                    >
                                </div>
                                <span class="meta-line">Ends {timerEndText} · Type digits or drag the end lantern</span>
                            {:else}
                                {#if timerUnstarted}
                                    <button
                                        type="button"
                                        class="display t hero-btn"
                                        aria-label="Edit timer duration"
                                        onclick={startEdit}
                                    >
                                        {timerLeftText}
                                    </button>
                                {:else}
                                    <span class={["display t", timerRunning && "acc"]}>{timerLeftText}</span>
                                {/if}
                                <span class="meta-line">
                                    {#if timerStatus === "ready"}
                                        {timerDurLabel} timer · Ends {timerEndText} if started now
                                    {:else if timerStatus === "paused"}
                                        Paused · {timerDurLabel} timer
                                    {:else}
                                        Ends {timerEndText} · {timerDurLabel} timer
                                    {/if}
                                </span>
                            {/if}
                        </div>
                        <EmberFuse
                            totalMs={timerTotalMs}
                            spentMs={timerSpentMs}
                            startMin={timerStartMin}
                            unstarted={timerUnstarted}
                            editing={editActive}
                            {isDay}
                            format={settings.clockFormat}
                            onchange={onFuseChange}
                        />
                    </div>
                    <div class="lower">
                        <div class="act">
                            <span class="act-l">
                                <Button
                                    size={42}
                                    aria-label="Reset"
                                    disabled={timerUnstarted}
                                    onclick={() => timer.reset()}
                                >
                                    <Icon name="reset" size={17} />
                                </Button>
                            </span>
                            <span class="act-c">
                                <Button
                                    variant="lit"
                                    size="lg"
                                    onclick={() => {
                                        if (editActive) commitEdit(true);
                                        else timer.toggle();
                                    }}
                                >
                                    <Icon name={timerRunning ? "pause" : "play"} size={15} />
                                    {timerRunning ? "Pause" : timerStatus === "paused" ? "Resume" : "Start"}
                                </Button>
                            </span>
                            <span class="act-r">
                                <Button
                                    size="md"
                                    style="height:42px"
                                    aria-label="Add 5 minutes"
                                    onclick={() => {
                                        if (editActive) commitEdit(false);
                                        timer.add5();
                                    }}
                                >
                                    +5 min
                                </Button>
                            </span>
                        </div>
                        <div class="subrow">{@render timerPresetChips(true)}</div>
                    </div>
                </div>
            {:else}
                <div class="stage">
                    <div class="upper">
                        <div class="hero-block">
                            <span class="display t">{swText.main}<small>{swText.centis}</small></span>
                            <span class="meta-line">{swSubtitle}</span>
                            <span class="sr-only" aria-live="polite">{swScrubText ?? ""}</span>
                        </div>
                        <SplitRibbon
                            lapsChronoMs={swChronoLaps}
                            liveMs={swCurrentLapMs}
                            bestMs={swBest}
                            {isDay}
                            onscrub={(seg) => (scrubbedLap = seg)}
                        />
                    </div>
                    <div class="lower">
                        <div class="act">
                            <span class="act-l">
                                <Button
                                    size={42}
                                    aria-label="Reset"
                                    disabled={!swCanReset}
                                    onclick={() => {
                                        scrubbedLap = null;
                                        stopwatch.reset();
                                    }}
                                >
                                    <Icon name="reset" size={17} />
                                </Button>
                            </span>
                            <span class="act-c">
                                <Button variant="lit" size="lg" onclick={() => stopwatch.toggle()}>
                                    <Icon name={stopwatch.running ? "pause" : "play"} size={15} />
                                    {stopwatch.running ? "Pause" : "Start"}
                                </Button>
                            </span>
                            <span class="act-r">
                                <Button
                                    size="md"
                                    style="height:42px"
                                    aria-label="Lap"
                                    disabled={!stopwatch.running}
                                    onclick={recordLap}
                                >
                                    <Icon name="flag" size={15} />
                                    Lap
                                </Button>
                            </span>
                        </div>
                        <div class="subrow">
                            {#if stopwatch.hasUndo}
                                {@render undoLine("Stopwatch", () => stopwatch.undo())}
                            {:else if stopwatch.laps.length > 0 && swBestText && lastLap}
                                <span class="lapstrip">
                                    <span class="best">Best {swBestText.main}{swBestText.centis}</span>
                                    <span class="sep">·</span>
                                    <span>Last {lastLap.main}{lastLap.centis}</span>
                                    <span class="sep">·</span>
                                    <span>
                                        {stopwatch.laps.length}
                                        {stopwatch.laps.length === 1 ? "lap" : "laps"}
                                    </span>
                                </span>
                            {/if}
                        </div>
                    </div>
                </div>
            {/if}
        {/snippet}
    </Shelf>
{:else if tool === "clock"}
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
        {#snippet anchor()}
            <Anchor main={timerLeftText} tone={timerRunning ? "accent" : "ink"} />
        {/snippet}

        {#snippet under()}
            <div class="bar" aria-hidden="true">
                <i style:width="{timerPct}%"></i>
            </div>
            <div class="v-meta">
                {#if timerStatus === "ready"}
                    Ends {timerEndText} · if you start now
                {:else if timerStatus === "paused"}
                    Paused · {timerMinutes} min timer
                {:else}
                    Ends {timerEndText} · {timerMinutes} min timer
                {/if}
            </div>
        {/snippet}

        {#snippet body()}
            <div class="v-controls">
                <Button size={44} aria-label="Reset" disabled={timerStatus === "ready"} onclick={() => timer.reset()}>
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
            <div class="v-chips">{@render timerPresetChips(false)}</div>
        {/snippet}
    </Shelf>
{:else}
    <Shelf {layout} page="clock" {onnavigate} {onlook} bottom={toolSwitcher}>
        {#snippet anchor()}
            <Anchor main={swText.main} suffix={swText.centis} suffixSize="26px" />
        {/snippet}

        {#snippet under()}
            <div class="v-meta">
                Lap {stopwatch.laps.length + 1} · {swCurrentLap.main}{swCurrentLap.centis}
            </div>
        {/snippet}

        {#snippet body()}
            <div class="v-controls">
                <Button size={44} aria-label="Reset" disabled={!swCanReset} onclick={() => stopwatch.reset()}>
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
                <div class="v-chips">{@render undoLine("Stopwatch", () => stopwatch.undo())}</div>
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
        {/snippet}
    </Shelf>
{/if}

<style>
    .stage {
        position: relative;
        width: 688px;
        height: 236px;
        margin: 8px auto 0;
        display: flex;
        flex-direction: column;
        justify-content: space-between;
    }

    .stage.clock-stage {
        --phase: var(--wx-sun);
        --phase-tint: var(--sky-calm);
        display: block;
    }

    .stage.clock-stage.is-night {
        --phase: var(--lunar);
        --phase-tint: var(--lunar);
    }

    .upper {
        position: relative;
        width: 688px;
        height: 156px;
    }

    .readout {
        position: absolute;
        left: 50%;
        top: 72px;
        translate: -50% 0;
        display: flex;
        flex-direction: column;
        align-items: center;
        gap: 8px;
        cursor: pointer;
        border-radius: 16px;
        padding: 2px 10px;
    }

    .readout.analog {
        top: 52px;
        padding: 0;
        border-radius: 999px;
    }

    .t {
        font-size: 56px;
        font-weight: 450;
        white-space: nowrap;
        color: var(--ink);
    }

    .t.acc {
        color: var(--accent);
    }

    .t small {
        font-size: 22px;
        color: var(--ink-muted);
        margin-left: 2px;
        letter-spacing: 0;
    }

    .t .sub {
        font-size: 18px;
        color: var(--ink-muted);
        margin-left: 6px;
        letter-spacing: 0;
    }

    .hero-btn {
        cursor: pointer;
        border-radius: 12px;
    }

    .clock-below {
        position: absolute;
        left: 50%;
        top: 192px;
        translate: -50% 0;
        display: flex;
        flex-direction: column;
        align-items: center;
        gap: 6px;
    }

    .clock-below.analog-below {
        top: 180px;
    }

    .clock-stage .t {
        text-shadow: 0 0 28px color-mix(in oklab, var(--phase) 22%, transparent);
    }

    .clock-stage .t .sub {
        color: color-mix(in oklab, var(--phase) 62%, var(--ink-muted));
    }

    .date-hero {
        font: 500 19px/1.15 var(--font-display);
        color: color-mix(in oklab, var(--ink) 78%, var(--phase-tint));
        letter-spacing: -0.015em;
        white-space: nowrap;
    }

    .meta-line {
        font: 400 13.5px/1.2 var(--font-sans);
        color: var(--ink-soft);
        white-space: nowrap;
        font-variant-numeric: tabular-nums;
    }

    .meta-city {
        color: var(--ink-muted);
    }

    .meta-sep {
        color: var(--ink-muted);
        opacity: 0.55;
        margin: 0 5px;
    }

    .meta-dur {
        font-weight: 500;
        color: var(--phase);
    }

    .loc-link {
        font-weight: 500;
        color: var(--accent);
        cursor: pointer;
    }

    .hero-block {
        display: flex;
        flex-direction: column;
        align-items: center;
        gap: 8px;
        padding-top: 4px;
    }

    .edit-digits {
        display: inline-flex;
        align-items: baseline;
        gap: 2px;
    }

    .seg-digit {
        position: relative;
        display: inline-flex;
        align-items: center;
        justify-content: center;
        min-width: 72px;
        padding: 2px 8px 4px;
        border-radius: 12px;
        corner-shape: superellipse(1.3);
        color: var(--ink);
        cursor: pointer;
    }

    .seg-digit.active {
        background: var(--accent-soft);
        color: var(--accent);
    }

    .seg-digit.active::after {
        content: "";
        position: absolute;
        left: 16px;
        right: 16px;
        bottom: 1px;
        height: 2px;
        border-radius: 999px;
        background: var(--accent);
    }

    .edit-colon {
        color: var(--ink-muted);
        padding: 0 2px;
    }

    .lower {
        height: 80px;
        display: flex;
        flex-direction: column;
        align-items: center;
        justify-content: center;
        gap: 10px;
    }

    .act {
        width: 100%;
        display: grid;
        grid-template-columns: 1fr auto 1fr;
        align-items: center;
        gap: 12px;
    }

    .act-l {
        justify-self: end;
    }

    .act-c {
        justify-self: center;
    }

    .act-r {
        justify-self: start;
    }

    .subrow {
        display: flex;
        justify-content: center;
        align-items: center;
        min-height: 26px;
    }

    .lapstrip {
        display: flex;
        gap: 14px;
        font: 400 12.5px/1 var(--font-sans);
        color: var(--ink-soft);
        font-variant-numeric: tabular-nums;
    }

    .lapstrip .best {
        color: var(--accent);
        font-weight: 500;
    }

    .lapstrip .sep {
        color: var(--ink-muted);
        opacity: 0.6;
    }

    .bar {
        width: 180px;
        position: relative;
        height: 3px;
        border-radius: 3px;
        background: var(--track);
        overflow: hidden;
    }

    .bar i {
        position: absolute;
        inset: 0 auto 0 0;
        border-radius: 3px;
        background: var(--accent);
        box-shadow: 0 0 8px color-mix(in oklab, var(--accent) 60%, transparent);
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

    .horizon-switch {
        margin-top: -10px;
    }
</style>
