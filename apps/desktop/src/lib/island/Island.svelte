<script lang="ts">
    import { tick } from "svelte";
    import { MediaQuery } from "svelte/reactivity";
    import { accentFor } from "../accent.ts";
    import Wisp from "../mascot/Wisp.svelte";
    import { isNight, mood } from "../mascot/mood.ts";
    import { TINTS, type EmotionName } from "../mascot/rig.ts";
    import { restLift } from "../mascot/wisp.ts";
    import { media } from "../modules/media.svelte.ts";
    import { stopwatch } from "../modules/stopwatch.svelte.ts";
    import { onTimerDone, timer } from "../modules/timer.svelte.ts";
    import { weather } from "../modules/weather.svelte.ts";
    import Clock, { type ClockTool } from "../pages/Clock.svelte";
    import Home from "../pages/Home.svelte";
    import Settings, { type PreviewKind, type SettingsSection } from "../pages/Settings.svelte";
    import {
        fitWindow,
        holdFocus,
        idleSeconds,
        followCursor,
        onCursor,
        onFullscreen,
        onOutside,
        onToggle,
        setHideFullscreen,
        watchOutside,
    } from "../platform/window.ts";
    import { settings } from "../settings.svelte.ts";
    import { now } from "../tick.svelte.ts";
    import { GLANCE, LIVE, NOTCH, OPEN_WIDTH, PEEK, RADIUS, WISP_OPEN } from "./notch.ts";
    import Live from "./Live.svelte";
    import { live, peekRight, type PeekInput } from "./peek.ts";
    import Peek from "./Peek.svelte";
    import type { Page } from "./Shelf.svelte";
    import { next, type Island, type IslandEvent } from "./state.ts";

    const HOVER_DELAY_MS = 120;
    const OUTSIDE_GRACE_MS = 400;
    const GLANCE_HOLD_MS = 4000;
    const GLANCE_QUEUE_MAX_MS = 10 * 60_000;

    const light = new MediaQuery("(prefers-color-scheme: light)");
    let islandState = $state<Island>("rest");
    let page = $state<Page>("home");
    let returnPage = $state<"home" | "clock">("home");
    let clockTool = $state<ClockTool>("clock");
    let settingsSection = $state<SettingsSection>("general");
    let openLocationSearch = $state(false);
    let fullscreenHidden = $state(false);

    let openContentHeight = $state(260);
    let held = $state({ width: NOTCH.width, height: NOTCH.height });
    let wispRef = $state<ReturnType<typeof Wisp>>();
    let islandEl = $state<HTMLDivElement>();

    let hoverTimer = 0;
    let closedOutsideAt = 0;
    let glanceTimer = 0;
    let activeGlance = $state<{ minutes: number } | null>(null);
    let queuedGlance = $state<{ minutes: number; at: number } | null>(null);

    let idleS = $state(0);
    let previewEmotion = $state<EmotionName | null>(null);
    let previewTimer = 0;

    const calmOverride = $derived(settings.calm === "system" ? undefined : settings.calm === "on");

    $effect(() => {
        if (typeof document === "undefined") return;
        if (settings.calm === "on") document.documentElement.dataset.calm = "true";
        else delete document.documentElement.dataset.calm;
    });

    $effect(() => {
        setHideFullscreen(settings.hideFullscreen);
    });

    $effect(() => {
        if (typeof document === "undefined") return;
        const style = document.documentElement.style;
        if (!settings.matchAccent) {
            for (const name of ["--accent", "--accent-ink", "--accent-soft", "--glass-glow"])
                style.removeProperty(name);
            return;
        }
        const day = light.current;
        const { accent, ink } = accentFor(settings.tint, day ? "day" : "dark");
        style.setProperty("--accent", accent);
        style.setProperty("--accent-ink", ink);
        style.setProperty("--accent-soft", `color-mix(in oklab, ${accent} ${day ? 12 : 16}%, transparent)`);
        const glow = TINTS[settings.tint][day ? "day" : "dark"].glow;
        style.setProperty("--glass-glow", `color-mix(in oklab, ${glow} ${day ? 14 : 12}%, transparent)`);
    });

    $effect(() => onFullscreen((hidden) => (fullscreenHidden = hidden)));

    $effect(() => followCursor(settings.follow));
    $effect(() => onCursor((x, y) => wispRef?.look(x, y)));

    // Poll idle time only inside the night window with Sleep at night on.
    $effect(() => {
        if (!settings.sleepAtNight || !settings.expressions) {
            idleS = 0;
            return;
        }
        const nightNow = isNight(now("minute"));
        if (!nightNow) {
            idleS = 0;
            return;
        }
        let cancelled = false;
        const poll = async () => {
            const s = await idleSeconds();
            if (!cancelled) idleS = s;
        };
        void poll();
        const intervalMs = idleS >= 300 ? 5000 : 60_000;
        const id = window.setInterval(() => void poll(), intervalMs);
        return () => {
            cancelled = true;
            clearInterval(id);
        };
    });

    function playGlance(minutes: number) {
        activeGlance = { minutes };
        dispatch("glance");
        clearTimeout(glanceTimer);
        glanceTimer = window.setTimeout(() => {
            dispatch("glanceEnd");
            activeGlance = null;
        }, GLANCE_HOLD_MS);
    }

    $effect(() =>
        onTimerDone((minutes) => {
            if (islandState === "rest" && !fullscreenHidden) {
                playGlance(minutes);
            } else {
                queuedGlance = { minutes, at: Date.now() };
            }
        }),
    );

    $effect(() => {
        if (islandState === "rest" && !fullscreenHidden && queuedGlance) {
            const item = queuedGlance;
            queuedGlance = null;
            if (Date.now() - item.at <= GLANCE_QUEUE_MAX_MS) {
                playGlance(item.minutes);
            }
        }
    });

    const moodNow = $derived(now("second"));

    const activity = $derived.by<PeekInput>(() => {
        const ms = moodNow.getTime();
        const timerStatus = timer.status(ms);
        return {
            timer:
                timerStatus === "running" || timerStatus === "paused" ? { active: true, leftMs: timer.left(ms) } : null,
            stopwatch: stopwatch.running ? { running: true, elapsedMs: stopwatch.elapsed(ms) } : null,
            media: media.session ? { playing: media.session.playing, title: media.session.title } : null,
            weather: weather.data ? { temp: weather.temp(weather.data.current.temperature_2m) } : null,
            now: moodNow,
        };
    });

    const liveData = $derived(islandState === "rest" && settings.live ? live(activity) : null);

    const target = $derived.by(() => {
        switch (islandState) {
            case "rest":
                return liveData ? LIVE : NOTCH;
            case "peek":
                return PEEK;
            case "glance":
                return GLANCE;
            case "open":
                return { width: OPEN_WIDTH[settings.layout], height: Math.max(NOTCH.height, openContentHeight) };
        }
    });

    const radius = $derived(
        islandState === "open" ? RADIUS.open : islandState === "glance" ? RADIUS.glance : RADIUS.notch,
    );

    const stage = $derived({
        width: Math.max(target.width, held.width),
        height: Math.max(target.height, held.height),
    });

    $effect(() => {
        if (target.width > held.width || target.height > held.height) {
            held = {
                width: Math.max(target.width, held.width),
                height: Math.max(target.height, held.height),
            };
        }
    });

    const wispScale = $derived(islandState === "open" ? 1 : islandState === "glance" ? 0.72 : 0.75);
    const wispY = $derived(
        islandState === "open"
            ? 4
            : islandState === "glance"
              ? 2 - restLift(WISP_OPEN * 0.72) * 0.25
              : -restLift(NOTCH.height),
    );

    const timerRunning = $derived(timer.status(moodNow.getTime()) === "running");

    const emotion = $derived.by<EmotionName>(() => {
        if (previewEmotion) return previewEmotion;
        if (islandState === "open" && page === "settings" && settingsSection === "wisp") return "content";
        return mood({
            expressions: settings.expressions,
            glance: islandState === "glance",
            night: isNight(moodNow),
            idleS: islandState === "open" ? 0 : idleS,
            sleepAtNight: settings.sleepAtNight,
            timerRunning,
            playStartedAt: media.startedAt,
            now: moodNow.getTime(),
        });
    });

    const peekData = $derived(islandState === "peek" ? peekRight(activity) : null);

    function dispatch(event: IslandEvent) {
        const prev = islandState;
        const nextState = next(islandState, event);
        if (nextState === prev) return;
        islandState = nextState;
        if (prev === "open" && nextState !== "open") {
            holdFocus(false);
            openLocationSearch = false;
            if (page === "settings") page = returnPage;
        }
        if (nextState === "open") {
            weather.refreshIfNeeded();
        }
    }

    async function handleToggle(keyboard: boolean) {
        clearTimeout(hoverTimer);
        const opening = islandState !== "open";
        dispatch("toggle");
        if (opening && keyboard) {
            holdFocus(true);
            await tick();
            islandEl?.querySelector<HTMLButtonElement>("[data-page-tab]")?.focus();
        }
    }

    const isOpen = $derived(islandState === "open");
    $effect(() => watchOutside(isOpen));
    $effect(() =>
        onOutside(() => {
            closedOutsideAt = Date.now();
            dispatch("close");
        }),
    );

    // A tray click is also an outside click; without the grace it would close Wisp and instantly reopen it.
    $effect(() =>
        onToggle((keyboard) => {
            if (islandState === "rest" && Date.now() - closedOutsideAt < OUTSIDE_GRACE_MS) return;
            void handleToggle(keyboard);
        }),
    );

    function onEnterRest() {
        if (islandState !== "rest") return;
        clearTimeout(hoverTimer);
        hoverTimer = window.setTimeout(() => dispatch("hover"), HOVER_DELAY_MS);
    }

    // The widened glass (live activity, Peek) is part of the target; the Wisp button already handles its own click.
    function openFromGlass(event: MouseEvent) {
        if (islandState === "open" || event.target !== event.currentTarget) return;
        void handleToggle(false);
    }

    function onLeaveIsland() {
        clearTimeout(hoverTimer);
        if (islandState === "peek") dispatch("leave");
    }

    function settle(event: TransitionEvent & { currentTarget: HTMLElement }) {
        if (event.target !== event.currentTarget) return;
        const el = event.currentTarget;
        if (Math.abs(el.offsetWidth - target.width) <= 2 && Math.abs(el.offsetHeight - target.height) <= 2) {
            held = { width: target.width, height: target.height };
        }
    }

    function navigate(nextPage: Page) {
        if (nextPage === "settings" && page !== "settings") {
            returnPage = page;
        }
        if (nextPage !== "settings") openLocationSearch = false;
        page = nextPage;
    }

    function openLocationInSettings() {
        if (page !== "settings") returnPage = page;
        settingsSection = "general";
        openLocationSearch = true;
        page = "settings";
    }

    function playPreview(kind: PreviewKind) {
        clearTimeout(previewTimer);
        previewEmotion = null;
        if (kind === "follow") {
            wispRef?.look(120, 40);
            previewTimer = window.setTimeout(() => {
                wispRef?.look(600, 40);
                previewTimer = window.setTimeout(() => wispRef?.look(null), 350);
            }, 350);
        } else if (kind === "expressions") {
            previewEmotion = "happy";
            previewTimer = window.setTimeout(() => (previewEmotion = null), 800);
        } else if (kind === "sleep") {
            previewEmotion = "drowsy";
            previewTimer = window.setTimeout(() => (previewEmotion = null), 900);
        } else if (kind === "calm" || kind === "tint") {
            wispRef?.blink();
        }
    }

    function onKeyDown(e: KeyboardEvent) {
        if (islandState !== "open") return;
        const targetEl = e.target as HTMLElement | null;
        const typing = targetEl?.tagName === "INPUT" || targetEl?.tagName === "TEXTAREA";
        if (e.key === "Escape") {
            if (page === "settings") {
                page = returnPage;
                openLocationSearch = false;
            } else {
                dispatch("close");
            }
            return;
        }
        if (typing) return;
        if (e.key === "1") navigate("home");
        else if (e.key === "2") navigate("clock");
    }
</script>

<svelte:window onkeydown={onKeyDown} />

<div
    class="flex shrink-0 justify-center"
    style:width="{stage.width}px"
    style:height="{stage.height}px"
    {@attach fitWindow}
>
    <!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_noninteractive_element_interactions -->
    <div
        bind:this={islandEl}
        role="region"
        aria-label="Wisp"
        class={[
            "glass island relative flex shrink-0 flex-col items-center overflow-hidden",
            islandState === "open" && "open",
        ]}
        style:width="{target.width}px"
        style:height="{target.height}px"
        style:border-bottom-left-radius="{radius}px"
        style:border-bottom-right-radius="{radius}px"
        onpointerenter={onEnterRest}
        onpointerleave={onLeaveIsland}
        ontransitionend={settle}
        onclick={openFromGlass}
    >
        <!-- One persistent Wisp instance across Rest, Peek, Glance and Open -->
        <button
            type="button"
            class={["wisp-anchor", islandState === "open" && "is-open"]}
            style:transform="translateY({wispY}px) scale({wispScale})"
            aria-label={islandState === "open" ? "Close Wisp" : "Open Wisp"}
            aria-expanded={islandState === "open"}
            onclick={() => void handleToggle(false)}
        >
            <Wisp
                bind:this={wispRef}
                {emotion}
                lod="full"
                mode={light.current ? "day" : "dark"}
                tint={settings.tint}
                follow={settings.follow}
                calm={calmOverride}
                class="h-[64px]"
            />
        </button>

        {#if liveData}
            <Live live={liveData} />
        {:else if islandState === "peek" && peekData}
            <Peek now={moodNow} right={peekData} />
        {:else if islandState === "glance" && activeGlance}
            <div class="glance-line">
                Timer done <span class="muted">· {activeGlance.minutes} min</span>
            </div>
        {:else if islandState === "open"}
            <div class="open-shell" bind:clientHeight={openContentHeight}>
                {#if page === "home"}
                    <Home
                        onnavigate={navigate}
                        onopenlocation={openLocationInSettings}
                        onlook={(x, y) => wispRef?.look(x, y)}
                    />
                {:else if page === "clock"}
                    <Clock
                        tool={clockTool}
                        ontool={(t) => (clockTool = t)}
                        onnavigate={navigate}
                        onlook={(x, y) => wispRef?.look(x, y)}
                        onblink={() => wispRef?.blink()}
                    />
                {:else}
                    <Settings
                        section={settingsSection}
                        onsection={(s) => (settingsSection = s)}
                        ondone={() => (page = returnPage)}
                        onpreview={playPreview}
                        initialSearch={openLocationSearch}
                    />
                {/if}
            </div>
        {/if}
    </div>
</div>

<style>
    /* Width leads and height follows on the way out; height leads on the way back, so the glass pours open and drains shut. */
    .island {
        corner-shape: superellipse(1.3);
        transition:
            height 320ms var(--ease-fold),
            width 400ms var(--ease-fold),
            border-radius 320ms var(--ease-fold);
    }

    .island.open {
        transition:
            width 480ms var(--ease-unfold),
            height 580ms var(--ease-unfold),
            border-radius 580ms var(--ease-unfold);
    }

    .wisp-anchor {
        position: absolute;
        top: 0;
        left: 50%;
        translate: -50% 0;
        transform-origin: top center;
        z-index: 3;
        display: grid;
        place-items: center;
        cursor: pointer;
        border-radius: 16px;
        transition: transform 420ms var(--ease-fold);
    }

    .island.open .wisp-anchor {
        transition: transform 520ms var(--ease-unfold);
    }

    .glance-line {
        position: absolute;
        bottom: 12px;
        font-size: 13px;
        white-space: nowrap;
        color: var(--ink);
    }

    .glance-line .muted {
        color: var(--ink-muted);
    }

    .open-shell {
        width: 100%;
    }

    @media (prefers-reduced-motion: reduce) {
        .island,
        .island.open,
        .wisp-anchor,
        .island.open .wisp-anchor {
            transition-duration: 1ms;
        }
    }

    :global(:root[data-calm="true"]) .island,
    :global(:root[data-calm="true"]) .island.open,
    :global(:root[data-calm="true"]) .wisp-anchor,
    :global(:root[data-calm="true"]) .island.open .wisp-anchor {
        transition-duration: 1ms;
    }
</style>
