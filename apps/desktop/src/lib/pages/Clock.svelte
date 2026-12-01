<script lang="ts">
    import { MediaQuery } from "svelte/reactivity";
    import { solarSummary, type RibbonSegment } from "../modules/clock.ts";
    import {
        POMODORO_PRESETS,
        cycleTotalMs,
        isBreakPhase,
        matchCadencePreset,
        sanitizeCadence,
        type PomodoroCadence,
        type PomodoroState,
    } from "../modules/pomodoro.ts";
    import { pomodoro } from "../modules/pomodoro.svelte.ts";
    import { stopwatch } from "../modules/stopwatch.svelte.ts";
    import { MAX_DURATION_MS, MIN_DURATION_MS } from "../modules/timer.ts";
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
    import LanternChain from "../ui/LanternChain.svelte";
    import Menu, { type MenuItem } from "../ui/Menu.svelte";
    import Button from "../ui/primitives/Button.svelte";
    import Segmented from "../ui/primitives/Segmented.svelte";
    import Skeleton from "../ui/primitives/Skeleton.svelte";
    import SkyDome from "../ui/SkyDome.svelte";
    import SplitRibbon from "../ui/SplitRibbon.svelte";
    import Widget from "../ui/Widget.svelte";

    export type ClockTool = "clock" | "timer" | "pomodoro" | "stopwatch";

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
        weather.hasLocation && weather.data?.daily && !weather.pending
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

    const timerTotalSec = $derived(Math.round(timerTotalMs / 1000));
    const timerDisplayH = $derived(Math.floor(timerTotalSec / 3600));
    const timerDisplayM = $derived(Math.floor((timerTotalSec % 3600) / 60));
    const timerDisplayS = $derived(timerTotalSec % 60);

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

    function startEdit(initialIdx = 0) {
        if (!timerUnstarted) return;
        editBeforeMs = timerTotalMs;
        loadEditFields(timerTotalMs);
        editIdx = initialIdx;
        editFresh = true;
        editing = true;
        holdFocus(true);
    }

    function stepTimerSegment(kind: 0 | 1 | 2, delta: number) {
        if (!timerUnstarted) return;
        const stepMs = kind === 0 ? 3_600_000 : kind === 1 ? 60_000 : 1_000;
        const nextMs = Math.min(MAX_DURATION_MS, Math.max(MIN_DURATION_MS, timerTotalMs + delta * stepMs));
        timer.setDuration(nextMs);
        if (editing) loadEditFields(nextMs);
    }

    function onTimerSegmentWheel(e: WheelEvent, kind: 0 | 1 | 2) {
        if (!timerUnstarted) return;
        e.preventDefault();
        const dir = e.deltaY < 0 ? 1 : -1;
        stepTimerSegment(kind, e.shiftKey ? dir * 5 : dir);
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

    const pomoStatus = $derived(pomodoro.status(nowSecMs));
    const pomoRunning = $derived(pomoStatus === "running");
    const pomoFresh = $derived(
        pomoStatus === "ready" && pomodoro.state.phase === "focus" && pomodoro.state.round === 1,
    );
    const pomoBreak = $derived(isBreakPhase(pomodoro.state.phase));
    const pomoLeftMs = $derived(pomodoro.left(nowSecMs));
    const pomoLeftText = $derived(clockText(pomoLeftMs).main);
    const pomoEnd = $derived(parts(new Date(pomodoro.endsAt(nowSecMs)), undefined, settings.clockFormat));
    const pomoEndText = $derived(pomoEnd.suffix ? `${pomoEnd.main} ${pomoEnd.suffix}` : pomoEnd.main);
    const pomoCycleEnd = $derived(parts(new Date(nowSecMs + pomodoro.cycleTotalMs()), undefined, settings.clockFormat));
    const pomoCycleEndText = $derived(
        pomoCycleEnd.suffix ? `${pomoCycleEnd.main} ${pomoCycleEnd.suffix}` : pomoCycleEnd.main,
    );
    const pomoPct = $derived(pomodoro.progress(nowSecMs) * 100);
    const pomoNextBreakLabel = $derived(
        pomodoro.state.round >= pomodoro.cadence.rounds
            ? `${pomodoro.cadence.longMin} min long break`
            : `${pomodoro.cadence.breakMin} min break`,
    );

    let cadenceMenuOpen = $state(false);
    let pomoEditing = $state(false);
    let pomoDraft = $state<PomodoroCadence>({ focusMin: 25, breakMin: 5, longMin: 15, rounds: 4 });
    let pomoSlot = $state(0);
    let pomoFreshDigit = $state(true);

    const pomoEditActive = $derived(pomoEditing && pomoFresh && tool === "pomodoro");
    const pomoPreviewState = $derived<PomodoroState>(
        pomoEditActive ? { cadence: pomoDraft, phase: "focus", round: 1 } : pomodoro.state,
    );
    const pomoDraftCycleLabel = $derived(duration(cycleTotalMs(pomoDraft)));

    const CADENCE_ITEMS: MenuItem[] = [
        ...POMODORO_PRESETS.map((p) => ({
            id: p.id,
            label: p.label,
            detail: `${p.name} · ${p.longMin}m long · ${p.rounds} rounds`,
        })),
        {
            id: "custom",
            label: "Custom…",
            detail: "Focus, breaks & rounds",
            icon: "sliders",
            divider: true,
        },
    ];
    const currentPresetId = $derived(matchCadencePreset(pomodoro.cadence));

    function openPomoCustom() {
        pomoDraft = { ...pomodoro.cadence };
        pomoSlot = 0;
        pomoFreshDigit = true;
        pomoEditing = true;
        holdFocus(true);
    }

    function cancelPomoCustom() {
        pomoEditing = false;
        holdFocus(false);
    }

    function commitPomoCustom(andStart: boolean) {
        pomodoro.setCadence(sanitizeCadence(pomoDraft));
        pomoEditing = false;
        holdFocus(false);
        if (andStart) pomodoro.start();
    }

    function pickCadence(id: string) {
        if (id === "custom") {
            openPomoCustom();
            return;
        }
        const preset = POMODORO_PRESETS.find((p) => p.id === id);
        if (preset) pomodoro.setCadence(preset);
    }

    const POMO_SLOTS: { key: keyof PomodoroCadence; label: string; unit: string; min: number; max: number }[] = [
        { key: "focusMin", label: "Focus", unit: "m", min: 1, max: 180 },
        { key: "breakMin", label: "Break", unit: "m", min: 1, max: 60 },
        { key: "longMin", label: "Long", unit: "m", min: 1, max: 90 },
        { key: "rounds", label: "Rounds", unit: "", min: 1, max: 8 },
    ];

    function stepPomoSlot(slotIdx: number, delta: number) {
        const spec = POMO_SLOTS[slotIdx];
        if (!spec) return;
        const next = Math.min(spec.max, Math.max(spec.min, pomoDraft[spec.key] + delta));
        pomoDraft = { ...pomoDraft, [spec.key]: next };
    }

    function onPomoSlotWheel(e: WheelEvent, slotIdx: number) {
        e.preventDefault();
        pomoSlot = slotIdx;
        pomoFreshDigit = true;
        const dir = e.deltaY < 0 ? 1 : -1;
        stepPomoSlot(slotIdx, e.shiftKey && slotIdx < 3 ? dir * 5 : dir);
    }

    function onPomoEditKeyDown(e: KeyboardEvent) {
        if (e.key === "Escape") {
            e.preventDefault();
            e.stopPropagation();
            cancelPomoCustom();
            return;
        }
        if (e.key === "Enter") {
            e.preventDefault();
            e.stopPropagation();
            commitPomoCustom(true);
            return;
        }
        if (e.key === "Tab") {
            e.preventDefault();
            e.stopPropagation();
            pomoSlot = (pomoSlot + (e.shiftKey ? 3 : 1)) % 4;
            pomoFreshDigit = true;
            return;
        }
        if (e.key === "ArrowRight") {
            e.preventDefault();
            e.stopPropagation();
            pomoSlot = Math.min(3, pomoSlot + 1);
            pomoFreshDigit = true;
            return;
        }
        if (e.key === "ArrowLeft") {
            e.preventDefault();
            e.stopPropagation();
            pomoSlot = Math.max(0, pomoSlot - 1);
            pomoFreshDigit = true;
            return;
        }
        if (e.key === "ArrowUp" || e.key === "ArrowDown") {
            e.preventDefault();
            e.stopPropagation();
            const dir = e.key === "ArrowUp" ? 1 : -1;
            stepPomoSlot(pomoSlot, e.shiftKey && pomoSlot < 3 ? dir * 5 : dir);
            pomoFreshDigit = true;
            return;
        }
        if (/^[0-9]$/.test(e.key)) {
            e.preventDefault();
            e.stopPropagation();
            const spec = POMO_SLOTS[pomoSlot];
            const d = Number(e.key);
            const cur = pomoDraft[spec.key];
            const raw = pomoFreshDigit ? d : cur * 10 + d;
            const clamped = Math.min(spec.max, Math.max(spec.min, raw || spec.min));
            pomoDraft = { ...pomoDraft, [spec.key]: clamped };
            pomoFreshDigit = false;
        }
    }

    const orbSize = 38;
    const orbIcon = 18;

    const TOOLS: { id: ClockTool; label: string; icon: IconName }[] = [
        { id: "clock", label: "Clock", icon: "clock" },
        { id: "timer", label: "Timer", icon: "timer" },
        { id: "pomodoro", label: "Pomodoro", icon: "pomodoro" },
        { id: "stopwatch", label: "Stopwatch", icon: "stopwatch" },
    ];

    function selectTool(next: ClockTool) {
        if (editing) {
            editing = false;
            holdFocus(false);
        }
        if (pomoEditing) {
            pomoEditing = false;
            holdFocus(false);
        }
        cadenceMenuOpen = false;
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
                running:
                    (t.id === "timer" && timerRunning) ||
                    (t.id === "pomodoro" && pomoRunning) ||
                    (t.id === "stopwatch" && stopwatch.running),
            }))}
            value={tool}
            label="Clock tools"
            size="sm"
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

{#snippet timerDialSeg(
    value: string,
    kind: 0 | 1 | 2,
    idx: number,
    active: boolean,
    label: string,
    onclick: () => void,
)}
    <span class={["dial-seg", active && "active"]} onwheel={(e) => onTimerSegmentWheel(e, kind)}>
        <button
            type="button"
            tabindex="-1"
            class="dial-chev up"
            aria-label="Increase {label}"
            onmousedown={(e) => e.preventDefault()}
            onclick={() => stepTimerSegment(kind, 1)}
        >
            <Icon name="up" size={12} />
        </button>
        <button
            type="button"
            tabindex={editActive ? -1 : 0}
            class="dial-hit"
            aria-label="Edit {label}"
            onmousedown={(e) => {
                if (editActive) e.preventDefault();
            }}
            {onclick}
        >
            {value}
        </button>
        <button
            type="button"
            tabindex="-1"
            class="dial-chev dn"
            aria-label="Decrease {label}"
            onmousedown={(e) => e.preventDefault()}
            onclick={() => stepTimerSegment(kind, -1)}
        >
            <Icon name="down" size={12} />
        </button>
    </span>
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
                            {#if weather.pending}
                                <Skeleton w="12em" />
                            {:else if solar}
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
                <div class="stage tool-stage">
                    <div class="hero-block">
                        <div class="hero-slot">
                            {#if editActive}
                                <!-- svelte-ignore a11y_no_noninteractive_tabindex, a11y_no_noninteractive_element_interactions -->
                                <div
                                    class="display t hero-dial editing"
                                    role="group"
                                    aria-label="Timer duration"
                                    tabindex="0"
                                    onkeydown={onEditKeyDown}
                                    onblur={() => commitEdit(false)}
                                    {@attach focusOnMount}
                                >
                                    {#if editShowH}
                                        {@render timerDialSeg(String(editH), 0, 0, editIdx === 0, "hours", () => {
                                            editIdx = 0;
                                            editFresh = true;
                                        })}<span class="edit-colon">:</span>
                                    {/if}
                                    {@render timerDialSeg(
                                        pad2(editM),
                                        1,
                                        editShowH ? 1 : 0,
                                        editIdx === (editShowH ? 1 : 0),
                                        "minutes",
                                        () => {
                                            editIdx = editShowH ? 1 : 0;
                                            editFresh = true;
                                        },
                                    )}<span class="edit-colon">:</span>
                                    {@render timerDialSeg(
                                        pad2(editS),
                                        2,
                                        editShowH ? 2 : 1,
                                        editIdx === (editShowH ? 2 : 1),
                                        "seconds",
                                        () => {
                                            editIdx = editShowH ? 2 : 1;
                                            editFresh = true;
                                        },
                                    )}
                                </div>
                            {:else if timerUnstarted}
                                <div class="display t hero-dial" role="group" aria-label="Timer duration">
                                    {#if timerDisplayH > 0}
                                        {@render timerDialSeg(String(timerDisplayH), 0, 0, false, "hours", () =>
                                            startEdit(0),
                                        )}<span class="edit-colon">:</span>
                                    {/if}
                                    {@render timerDialSeg(
                                        pad2(timerDisplayM),
                                        1,
                                        timerDisplayH > 0 ? 1 : 0,
                                        false,
                                        "minutes",
                                        () => startEdit(timerDisplayH > 0 ? 1 : 0),
                                    )}<span class="edit-colon">:</span>
                                    {@render timerDialSeg(
                                        pad2(timerDisplayS),
                                        2,
                                        timerDisplayH > 0 ? 2 : 1,
                                        false,
                                        "seconds",
                                        () => startEdit(timerDisplayH > 0 ? 2 : 1),
                                    )}
                                </div>
                            {:else}
                                <span class={["display t", timerRunning && "acc"]}>{timerLeftText}</span>
                            {/if}
                        </div>
                        <span class="meta-line">
                            {#if editActive}
                                Ends {timerEndText} · Type, scroll, or drag lantern
                            {:else if timerUnstarted}
                                {#if timer.hasUndo}
                                    {@render undoLine("Timer", () => timer.undo())}
                                {:else}
                                    Ends {timerEndText} · Scroll or click time to set
                                {/if}
                            {:else if timerStatus === "paused"}
                                Paused · {timerDurLabel} timer
                            {:else}
                                Ends {timerEndText} · {timerDurLabel} timer
                            {/if}
                        </span>
                    </div>
                    <div class="track-slot">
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
                    <div class="act">
                        <span class="act-l">
                            <Button
                                size={44}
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
                                size="lg"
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
                    <div class="stage-foot"></div>
                </div>
            {:else if tool === "pomodoro"}
                <div class="stage tool-stage">
                    <div class="hero-block">
                        <div class="hero-slot">
                            {#if pomoEditActive}
                                <!-- svelte-ignore a11y_no_noninteractive_tabindex, a11y_no_noninteractive_element_interactions -->
                                <div
                                    class="cadence-edit"
                                    role="group"
                                    aria-label="Custom Pomodoro cadence"
                                    tabindex="0"
                                    onkeydown={onPomoEditKeyDown}
                                    {@attach focusOnMount}
                                >
                                    {#each POMO_SLOTS as slot, idx (slot.key)}
                                        {#if idx > 0}
                                            <span class="cadence-slash" aria-hidden="true">{idx === 3 ? "×" : "/"}</span
                                            >
                                        {/if}
                                        <span class="cadence-slot" onwheel={(e) => onPomoSlotWheel(e, idx)}>
                                            <button
                                                type="button"
                                                tabindex="-1"
                                                class={["cadence-val", pomoSlot === idx && "active"]}
                                                aria-label={slot.label}
                                                onmousedown={(e) => e.preventDefault()}
                                                onclick={() => {
                                                    pomoSlot = idx;
                                                    pomoFreshDigit = true;
                                                }}
                                            >
                                                {pomoDraft[slot.key]}{#if slot.unit}<small>{slot.unit}</small>{/if}
                                            </button>
                                            <span class="cadence-lbl">{slot.label}</span>
                                        </span>
                                    {/each}
                                </div>
                            {:else}
                                <span class={["display t", pomoBreak ? "lunar" : pomoRunning && "acc"]}>
                                    {pomoLeftText}
                                </span>
                            {/if}
                        </div>
                        <span class="meta-line">
                            {#if pomoEditActive}
                                {pomoDraftCycleLabel} full cycle · Scroll or arrow keys to adjust
                            {:else if pomodoro.hasUndo}
                                {@render undoLine("Pomodoro", () => pomodoro.undo())}
                            {:else if pomoFresh}
                                Ends {pomoCycleEndText} · {pomodoro.cadence.breakMin} min breaks · {pomodoro.cadence
                                    .longMin} min long
                            {:else if pomoBreak}
                                <span class="phase-lunar">
                                    {pomodoro.state.phase === "longBreak" ? "Long break" : "Short break"}
                                </span>
                                · {pomoStatus === "paused" ? "Paused · " : ""}Ends {pomoEndText}
                            {:else if pomoStatus === "paused"}
                                Paused · Ends {pomoEndText}
                            {:else}
                                Ends {pomoEndText} · {pomoNextBreakLabel} next
                            {/if}
                        </span>
                    </div>
                    <div class="track-slot">
                        <LanternChain state={pomoPreviewState} nowMs={nowSecMs} editing={pomoEditActive} />
                    </div>
                    <div class="act">
                        {#if pomoEditActive}
                            <span class="act-l">
                                <Button size="lg" onclick={cancelPomoCustom}>Cancel</Button>
                            </span>
                            <span class="act-c">
                                <Button variant="lit" size="lg" onclick={() => commitPomoCustom(true)}>
                                    <Icon name="play" size={15} />
                                    Start
                                </Button>
                            </span>
                            <span class="act-r">
                                <Button size="lg" onclick={() => commitPomoCustom(false)}>Done</Button>
                            </span>
                        {:else}
                            <span class="act-l">
                                <Button
                                    size={44}
                                    aria-label="Reset"
                                    disabled={pomoFresh}
                                    onclick={() => {
                                        cadenceMenuOpen = false;
                                        pomodoro.reset();
                                    }}
                                >
                                    <Icon name="reset" size={17} />
                                </Button>
                            </span>
                            <span class="act-c">
                                <Button
                                    variant="lit"
                                    size="lg"
                                    onclick={() => {
                                        cadenceMenuOpen = false;
                                        pomodoro.toggle();
                                    }}
                                >
                                    <Icon name={pomoRunning ? "pause" : "play"} size={15} />
                                    {pomoRunning ? "Pause" : pomoStatus === "paused" ? "Resume" : "Start"}
                                </Button>
                            </span>
                            <span class="act-r menu-anchor">
                                {#if pomoFresh}
                                    <Button
                                        size="lg"
                                        selected={cadenceMenuOpen}
                                        aria-haspopup="menu"
                                        aria-expanded={cadenceMenuOpen}
                                        onclick={() => (cadenceMenuOpen = !cadenceMenuOpen)}
                                    >
                                        <span>{pomodoro.label}</span>
                                        <Icon name="down" size={14} />
                                    </Button>
                                    {#if cadenceMenuOpen}
                                        <Menu
                                            items={CADENCE_ITEMS}
                                            current={currentPresetId}
                                            align="start"
                                            onpick={pickCadence}
                                            onclose={() => (cadenceMenuOpen = false)}
                                        />
                                    {/if}
                                {:else}
                                    <Button size="lg" aria-label="Skip phase" onclick={() => pomodoro.skip()}>
                                        <Icon name="next" size={15} />
                                        Skip
                                    </Button>
                                {/if}
                            </span>
                        {/if}
                    </div>
                    <div class="stage-foot"></div>
                </div>
            {:else}
                <div class="stage tool-stage">
                    <div class="hero-block">
                        <div class="hero-slot">
                            <span class="display t">{swText.main}<small>{swText.centis}</small></span>
                        </div>
                        <span class="meta-line">{swSubtitle}</span>
                        <span class="sr-only" aria-live="polite">{swScrubText ?? ""}</span>
                    </div>
                    <div class="track-slot">
                        <SplitRibbon
                            lapsChronoMs={swChronoLaps}
                            liveMs={swCurrentLapMs}
                            bestMs={swBest}
                            {isDay}
                            onscrub={(seg) => (scrubbedLap = seg)}
                        />
                    </div>
                    <div class="act">
                        <span class="act-l">
                            <Button
                                size={44}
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
                            <Button size="lg" aria-label="Lap" disabled={!stopwatch.running} onclick={recordLap}>
                                <Icon name="flag" size={15} />
                                Lap
                            </Button>
                        </span>
                    </div>
                    <div class="stage-foot">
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
                {#if timer.hasUndo}
                    {@render undoLine("Timer", () => timer.undo())}
                {:else if timerStatus === "ready"}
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
        {/snippet}
    </Shelf>
{:else if tool === "pomodoro"}
    <Shelf {layout} page="clock" {onnavigate} {onlook} bottom={toolSwitcher}>
        {#snippet anchor()}
            <Anchor main={pomoLeftText} tone={pomoBreak ? "lunar" : pomoRunning ? "accent" : "ink"} />
        {/snippet}

        {#snippet under()}
            <div class={["bar", pomoBreak && "lunar"]} aria-hidden="true">
                <i style:width="{pomoPct}%"></i>
            </div>
            <div class="v-meta">
                {#if pomodoro.hasUndo}
                    {@render undoLine("Pomodoro", () => pomodoro.undo())}
                {:else if pomoFresh}
                    Ends {pomoCycleEndText} · {pomodoro.cadence.rounds} rounds
                {:else if pomoBreak}
                    {pomodoro.state.phase === "longBreak" ? "Long break" : "Short break"} · Ends {pomoEndText}
                {:else if pomoStatus === "paused"}
                    Paused · R{pomodoro.state.round}/{pomodoro.cadence.rounds}
                {:else}
                    R{pomodoro.state.round}/{pomodoro.cadence.rounds} · Ends {pomoEndText}
                {/if}
            </div>
        {/snippet}

        {#snippet body()}
            <div class="v-controls">
                <Button
                    size={44}
                    aria-label="Reset"
                    disabled={pomoFresh}
                    onclick={() => {
                        cadenceMenuOpen = false;
                        pomodoro.reset();
                    }}
                >
                    <Icon name="reset" size={18} />
                </Button>
                <Button
                    variant="lit"
                    size={58}
                    aria-label={pomoRunning ? "Pause" : pomoStatus === "paused" ? "Resume" : "Start"}
                    onclick={() => {
                        cadenceMenuOpen = false;
                        pomodoro.toggle();
                    }}
                >
                    <Icon name={pomoRunning ? "pause" : "play"} size={22} />
                </Button>
                <span class="menu-anchor">
                    {#if pomoFresh}
                        <Button
                            size={44}
                            selected={cadenceMenuOpen}
                            aria-label="Pomodoro cadence"
                            aria-haspopup="menu"
                            aria-expanded={cadenceMenuOpen}
                            onclick={() => (cadenceMenuOpen = !cadenceMenuOpen)}
                        >
                            <Icon name="sliders" size={17} />
                        </Button>
                        {#if cadenceMenuOpen}
                            <Menu
                                items={CADENCE_ITEMS.filter((i) => i.id !== "custom")}
                                current={currentPresetId}
                                align="end"
                                onpick={pickCadence}
                                onclose={() => (cadenceMenuOpen = false)}
                            />
                        {/if}
                    {:else}
                        <Button size={44} aria-label="Skip phase" onclick={() => pomodoro.skip()}>
                            <Icon name="next" size={18} />
                        </Button>
                    {/if}
                </span>
            </div>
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

    .stage.tool-stage {
        display: grid;
        grid-template-rows: 84px 64px 44px 22px;
        align-items: center;
        justify-items: center;
        padding-top: 10px;
        row-gap: 4px;
    }

    .track-slot {
        width: 688px;
        height: 64px;
        display: flex;
        align-items: center;
        justify-content: center;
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

    .t.lunar {
        color: var(--lunar);
    }

    .phase-lunar {
        font-weight: 500;
        color: var(--lunar);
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
        height: 84px;
        display: flex;
        flex-direction: column;
        align-items: center;
        justify-content: center;
        gap: 4px;
    }

    .hero-slot {
        height: 64px;
        display: flex;
        align-items: center;
        justify-content: center;
    }

    .hero-dial {
        display: inline-flex;
        align-items: center;
        gap: 4px;
    }

    .dial-seg {
        position: relative;
        display: inline-flex;
        align-items: center;
        justify-content: center;
        min-width: 74px;
        padding: 3px 8px;
        border-radius: 14px;
        corner-shape: superellipse(1.3);
        background: color-mix(in oklab, var(--ink) 5%, transparent);
        color: var(--ink);
        transition:
            background-color 140ms var(--ease-fold),
            color 140ms var(--ease-fold);
    }

    .hero-dial.editing .dial-seg {
        background: transparent;
    }

    .hero-dial.editing .dial-seg.active,
    .dial-seg.active {
        background: var(--accent-soft);
        color: var(--accent);
    }

    .dial-seg.active::after {
        content: "";
        position: absolute;
        left: 16px;
        right: 16px;
        bottom: 1px;
        height: 2px;
        border-radius: 999px;
        background: var(--accent);
    }

    .dial-hit {
        font: inherit;
        color: inherit;
        cursor: pointer;
        line-height: 1;
    }

    .dial-chev {
        position: absolute;
        left: 50%;
        translate: -50% 0;
        display: inline-flex;
        align-items: center;
        justify-content: center;
        width: 28px;
        height: 14px;
        color: var(--ink-muted);
        opacity: 0;
        cursor: pointer;
        transition:
            opacity 140ms var(--ease-fold),
            color 140ms var(--ease-fold);
    }

    .dial-chev.up {
        top: -13px;
    }

    .dial-chev.dn {
        bottom: -13px;
    }

    .dial-seg.active .dial-chev {
        color: var(--accent);
        opacity: 0.72;
    }

    @media (hover: hover) {
        .dial-seg:hover {
            background: color-mix(in oklab, var(--ink) 8%, transparent);
        }

        .dial-seg.active:hover {
            background: var(--accent-soft);
        }

        .dial-seg:hover .dial-chev {
            opacity: 0.65;
        }

        .dial-chev:hover {
            color: var(--ink);
            opacity: 1;
        }

        .dial-seg.active .dial-chev:hover {
            color: var(--accent);
            opacity: 1;
        }
    }

    .edit-colon {
        color: var(--ink-muted);
        padding: 0 2px;
    }

    .cadence-edit {
        display: inline-flex;
        align-items: baseline;
        gap: 12px;
    }

    .cadence-slot {
        display: flex;
        flex-direction: column;
        align-items: center;
        gap: 4px;
    }

    .cadence-val {
        position: relative;
        display: inline-flex;
        align-items: baseline;
        justify-content: center;
        gap: 2px;
        min-width: 66px;
        padding: 4px 10px 6px;
        border-radius: 12px;
        corner-shape: superellipse(1.3);
        font: 450 34px/1 var(--font-display);
        font-variant-numeric: tabular-nums;
        color: var(--ink);
        cursor: pointer;
        transition:
            background-color 140ms var(--ease-fold),
            color 140ms var(--ease-fold);
    }

    .cadence-val small {
        font-size: 14px;
        color: var(--ink-muted);
        font-weight: 400;
    }

    .cadence-val.active {
        background: var(--accent-soft);
        color: var(--accent);
    }

    .cadence-val.active::after {
        content: "";
        position: absolute;
        left: 16px;
        right: 16px;
        bottom: 1px;
        height: 2px;
        border-radius: 999px;
        background: var(--accent);
    }

    .cadence-lbl {
        font: 400 11.5px/1 var(--font-sans);
        color: var(--ink-muted);
    }

    .cadence-slash {
        font: 400 22px/1 var(--font-display);
        color: var(--ink-muted);
        opacity: 0.45;
        align-self: flex-start;
        margin-top: 9px;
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

    .menu-anchor {
        position: relative;
        display: inline-flex;
    }

    .stage-foot {
        height: 22px;
        display: flex;
        justify-content: center;
        align-items: center;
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

    .bar.lunar i {
        background: var(--lunar);
        box-shadow: 0 0 8px color-mix(in oklab, var(--lunar) 60%, transparent);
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

    @media (prefers-reduced-motion: reduce) {
        .dial-seg,
        .dial-chev,
        .cadence-val {
            transition-duration: 1ms;
        }
    }

    :global(:root[data-calm="true"]) .dial-seg,
    :global(:root[data-calm="true"]) .dial-chev,
    :global(:root[data-calm="true"]) .cadence-val {
        transition-duration: 1ms;
    }
</style>
