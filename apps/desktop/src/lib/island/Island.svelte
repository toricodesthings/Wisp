<script lang="ts">
    import Pressable from "../ui/primitives/Pressable.svelte";
    import { setContext, tick, untrack } from "svelte";
    import { MediaQuery } from "svelte/reactivity";
    import { accentFor } from "../accent.ts";
    import Wisp from "../mascot/Wisp.svelte";
    import {
        DESKTOP_TYPING_HOLD_MS,
        REACTIONS,
        TYPING_HOLD_MS,
        isNight,
        mood,
        sleepAt,
        type Reaction,
    } from "../mascot/mood.ts";
    import { EMOTIONS, NEUTRAL, TINTS, type EmotionName } from "../mascot/rig.ts";
    import { restLift } from "../mascot/wisp.ts";
    import { createLogger } from "../log.ts";
    import type { ClockTool } from "../modules/clock.ts";
    import { media } from "../modules/media.svelte.ts";
    import { onPomodoroDone, pomodoro } from "../modules/pomodoro.svelte.ts";
    import { isBreakPhase, type PomodoroEvent } from "../modules/pomodoro.ts";
    import { stopwatch } from "../modules/stopwatch.svelte.ts";
    import { onTimerDone, timer } from "../modules/timer.svelte.ts";
    import { doneIsFresh } from "../modules/timer.ts";
    import { weather } from "../modules/weather.svelte.ts";
    import { skyGlyph, wmo } from "../modules/weather.ts";
    import { backdropState, onBackdrop, updateBackdrop, type BackdropSnapshot } from "../platform/backdrop.ts";
    import {
        fitSize,
        fitWindow,
        holdFocus,
        idleSeconds,
        followCursor,
        onCursor,
        onDesktopTyping,
        onDisplayPower,
        onFullscreen,
        onOutside,
        onToggle,
        reportUse,
        setHideFullscreen,
        watchOutside,
        watchTyping,
    } from "../platform/window.ts";
    import { settings } from "../settings.svelte.ts";
    import { updates } from "../modules/update.svelte.ts";
    import { account } from "../modules/account.svelte.ts";
    import type { PreviewKind, SettingsSection } from "../settings.ts";
    import { now } from "../tick.svelte.ts";
    import { arrive, leave } from "./appear.ts";
    import { NOTCH, NOTICE, RADIUS, UPDATING, WISP_OPEN, glanceSize, openWidth, wingsSize } from "./notch.ts";
    import Live from "./Live.svelte";
    import { notices } from "../modules/notices.svelte.ts";
    import { testNotice } from "../platform/notices.ts";
    import type { GlanceNote } from "../modules/notices.ts";
    import { live, peekRight, type PeekInput } from "./peek.ts";
    import Peek from "./Peek.svelte";
    import type { Page } from "./Shelf.svelte";
    import { warmKey } from "./warm.ts";
    import {
        isSheet,
        keyPages,
        needsSecond,
        next,
        shownModules,
        wispAction,
        type Island,
        type IslandEvent,
        type TabId,
    } from "./state.ts";

    const log = createLogger("island");

    const LOADERS = {
        home: () => import("../pages/Home.svelte"),
        clock: () => import("../pages/Clock.svelte"),
        weather: () => import("../pages/Weather.svelte"),
        music: () => import("../pages/Music.svelte"),
        finance: () => import("../pages/Finance.svelte"),
        system: () => import("../pages/System.svelte"),
        notes: () => import("../pages/Notes.svelte"),
        settings: () => import("../pages/Settings.svelte"),
        customize: () => import("../pages/Customize.svelte"),
        profile: () => import("../pages/Profile.svelte"),
        notifications: () => import("../pages/Notifications.svelte"),
        notice: () => import("./NoticeGlance.svelte"),
        arrival: () => import("./NoticeArrival.svelte"),
        updating: () => import("./UpdateGlance.svelte"),
    } as const;
    type PageKey = keyof typeof LOADERS;
    type Loaded = { [K in PageKey]: Awaited<ReturnType<(typeof LOADERS)[K]>>["default"] };
    let pages = $state.raw<Partial<Loaded>>({});
    const loading = new Map<PageKey, Promise<void>>();

    function preloadPage(id: PageKey): Promise<void> | undefined {
        if (id === "settings") void preloadPage("customize");
        if (pages[id]) return;
        let pending = loading.get(id);
        if (!pending) {
            pending = LOADERS[id]()
                .then((m) => {
                    pages = { ...pages, [id]: m.default } as Partial<Loaded>;
                })
                .catch((err) => {
                    loading.delete(id);
                    log.error("page chunk failed to load", err);
                });
            loading.set(id, pending);
        }
        return pending;
    }

    setContext(warmKey, (id: Page) => void preloadPage(id));

    function warmFirstOpen() {
        const id = requestIdleCallback(
            () => {
                void preloadPage("home");
                void document.fonts?.load('600 16px "Outfit Variable"', "a");
                void document.fonts?.load('400 14px "Sora Variable"', "a");
            },
            { timeout: 150 },
        );
        return () => cancelIdleCallback(id);
    }

    function startCustomizing() {
        void preloadPage("customize");
        customizing = true;
    }

    let showSeq = 0;
    function show(next: Page) {
        const seq = ++showSeq;
        const ready = preloadPage(next);
        if (ready) void ready.then(() => seq === showSeq && (page = next));
        else page = next;
    }

    const HOVER_DELAY_MS = 120;
    const OUTSIDE_GRACE_MS = 400;
    const GLANCE_HOLD_MS = 4000;
    const TEST_DELAY_MS = 2000;
    const OPEN_REFRESH_DELAY_MS = 600;
    const CLOSE_UNMOUNT_FALLBACK_MS = 450;
    const MOOD_DWELL_MS = 600;
    const DOZE_AFTER_S = 60;
    const HELD_DWELL_MS = 250;
    const NON_TEXT_INPUTS = new Set([
        "range",
        "checkbox",
        "radio",
        "button",
        "submit",
        "reset",
        "color",
        "file",
        "hidden",
    ]);

    const light = new MediaQuery("(prefers-color-scheme: light)");
    const reducedMotion = new MediaQuery("(prefers-reduced-motion: reduce)");
    const reducedTransparency = new MediaQuery("(prefers-reduced-transparency: reduce)");
    const forcedColors = new MediaQuery("(forced-colors: active)");
    let islandState = $state<Island>("rest");
    let page = $state<Page>("home");
    let returnPage = $state<TabId>("home");
    let clockTool = $state<ClockTool>("clock");
    let settingsSection = $state<SettingsSection>("general");
    let customizing = $state(false);
    let openLocationSearch = $state(false);
    let fullscreenHidden = $state(false);
    let displayOn = $state(true);
    let backdrop = $state<BackdropSnapshot>({
        liveBlur: false,
        darkUrl: null,
        lightUrl: null,
        transparencyEnabled: false,
    });

    let openContentHeight = $state(260);
    let openMeasured = $state(false);
    let closingOpen = $state(false);
    let liveWing = $state(48);
    let peekWing = $state(48);
    let glanceText = $state(0);
    let noticeHeight = $state(150);
    let held = $state({ width: NOTCH.width, height: NOTCH.height });
    let wispRef = $state<ReturnType<typeof Wisp>>();
    let islandEl = $state<HTMLDivElement>();

    let hoverTimer = 0;
    let openRefreshTimer = 0;
    let closeUnmountTimer = 0;
    let closedOutsideAt = 0;
    let glanceTimer = 0;
    type OwnNote = Extract<GlanceNote, { kind: "own" }>;
    let activeGlance = $state<OwnNote | null>(null);
    let queuedGlance = $state<{ note: OwnNote; at: number } | null>(null);
    const updating = $derived(updates.phase === "installing" || updates.phase === "restarting");
    const notice = $derived(islandState === "glance" && updates.phase !== "restarting" ? notices.shown : null);
    const spoken = $derived((notices.shown?.banner ?? notices.arrival)?.notice);

    let idleS = $state(0);
    let previewEmotion = $state<EmotionName | null>(null);
    let previewTimer = 0;

    let reaction = $state<EmotionName | null>(null);
    let reactionTimer = 0;
    let typing = $state(false);
    let typingTimer = 0;
    let desktopTyping = $state(false);
    let desktopTypingTimer = 0;
    let heldEmotion = $state<EmotionName | null>(null);
    let heldAt = 0;
    let heldTimer = 0;
    let weatherOpenedAt: number | null = null;
    let closedAt: number | null = null;
    let shownMood = $state<EmotionName>("neutral");
    let moodAt = 0;
    let dwellTimer = 0;

    const calmOverride = $derived(settings.calm === "system" ? undefined : settings.calm === "on");

    function syncCalm() {
        if (typeof document === "undefined") return;
        if (settings.calm === "on") document.documentElement.dataset.calm = "true";
        else delete document.documentElement.dataset.calm;
    }

    function syncHideFullscreen() {
        setHideFullscreen(settings.hideFullscreen);
    }

    function syncAccent() {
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
    }

    function syncFollow() {
        followCursor(wantsCursor);
    }

    function syncWatchTyping() {
        watchTyping(settings.expressions);
    }

    const counting = $derived(timer.status() === "running" || pomodoro.status() === "running");
    function syncUse() {
        reportUse(islandState !== "rest", counting);
    }

    let appliedDarkUrl: string | null = null;
    let appliedLightUrl: string | null = null;
    let backdropSyncedOnce = false;

    function applyBackdrop(s: BackdropSnapshot | null) {
        if (!s) return;
        if (
            s.liveBlur === backdrop.liveBlur &&
            s.darkUrl === backdrop.darkUrl &&
            s.lightUrl === backdrop.lightUrl &&
            s.transparencyEnabled === backdrop.transparencyEnabled
        ) {
            return;
        }
        backdrop = s;
    }

    function syncStage() {
        fitSize(stage.width, stage.height);
    }

    function applyWallpaper(root: HTMLElement, name: string, url: string | null | undefined) {
        if (url) root.style.setProperty(name, `url("${url}")`);
        else root.style.removeProperty(name);
    }

    function applyWallpapers(root: HTMLElement) {
        if (backdrop.darkUrl !== appliedDarkUrl) {
            appliedDarkUrl = backdrop.darkUrl;
            applyWallpaper(root, "--mica-dark", appliedDarkUrl);
        }
        if (backdrop.lightUrl !== appliedLightUrl) {
            appliedLightUrl = backdrop.lightUrl;
            applyWallpaper(root, "--mica-light", appliedLightUrl);
        }
    }

    function allowsTransparency(): boolean {
        if (settings.glass !== "mica" || !backdrop.transparencyEnabled) return false;
        return !reducedTransparency.current && !forcedColors.current;
    }

    function micaMode(allowed: boolean): "live" | "on" | "off" {
        if (!allowed) return "off";
        if (backdrop.liveBlur) return "live";
        return backdrop.darkUrl && backdrop.lightUrl ? "on" : "off";
    }

    function isCalm(): boolean {
        return settings.calm === "on" || reducedMotion.current;
    }

    function syncLiveBlur(active: boolean) {
        // Wait for measureOpen to report the mounted page's height in this flush so DWM starts one height animation.
        if (islandState === "open" && !openMeasured && pages[page]) return;
        const instant = !backdropSyncedOnce || isCalm();
        backdropSyncedOnce = true;
        updateBackdrop({
            width: target.width,
            height: target.height,
            radius,
            unfold: islandState === "open",
            instant,
            active,
        });
    }

    function syncBackdrop() {
        if (typeof document === "undefined") return;
        const root = document.documentElement;
        const allowed = allowsTransparency();
        applyWallpapers(root);
        const nextMica = micaMode(allowed);
        if (root.dataset.mica !== nextMica) root.dataset.mica = nextMica;
        if (backdrop.liveBlur) syncLiveBlur(allowed);
    }

    $effect(() => {
        void backdropState().then(applyBackdrop);
        return onBackdrop(applyBackdrop);
    });

    $effect(() =>
        onFullscreen((hidden) => {
            fullscreenHidden = hidden;
            playQueuedGlance();
        }),
    );

    $effect(() => {
        if (settings.notifications !== "on") return;
        return untrack(() => {
            void preloadPage("notice");
            void preloadPage("arrival");
            return notices.watch();
        });
    });

    $effect(() => onDisplayPower((on) => (displayOn = on)));

    $effect(() =>
        onCursor((x, y) => {
            wispRef?.look(x, y);
            if (idleS >= sleepTimes.drowsy) idleS = 0;
        }),
    );

    $effect(() =>
        onDesktopTyping(() => {
            desktopTyping = true;
            if (idleS >= sleepTimes.drowsy) idleS = 0;
            clearTimeout(desktopTypingTimer);
            desktopTypingTimer = window.setTimeout(() => (desktopTyping = false), DESKTOP_TYPING_HOLD_MS);
        }),
    );

    function isTextInput(target: EventTarget | null): boolean {
        if (!(target instanceof HTMLElement)) return false;
        if (target.tagName === "TEXTAREA" || target.isContentEditable) return true;
        return target.tagName === "INPUT" && !NON_TEXT_INPUTS.has((target as HTMLInputElement).type);
    }

    function clearTyping() {
        clearTimeout(typingTimer);
        typing = false;
    }

    function onIslandInput(event: Event) {
        if (islandState !== "open" || !isTextInput(event.target)) return;
        desktopTyping = false;
        clearTimeout(desktopTypingTimer);
        typing = true;
        clearTimeout(typingTimer);
        typingTimer = window.setTimeout(() => (typing = false), TYPING_HOLD_MS);
    }

    function onIslandFocusOut(event: FocusEvent) {
        if (isTextInput(event.target)) clearTyping();
    }

    function cue(r: Reaction | null) {
        if (!r || !settings.expressions) return;
        reaction = r.emotion;
        clearTimeout(reactionTimer);
        reactionTimer = window.setTimeout(() => (reaction = null), r.ms);
    }

    function feel(e: EmotionName | null) {
        untrack(() => {
            clearTimeout(heldTimer);
            if (e === heldEmotion) return;
            const apply = () => {
                heldEmotion = e;
                heldAt = Date.now();
            };
            const wait = heldAt + HELD_DWELL_MS - Date.now();
            if (e === null || heldEmotion === null || wait <= 0) apply();
            else heldTimer = window.setTimeout(apply, wait);
        });
    }

    const shown = $derived(shownModules(settings.pageOrder, settings.pagesOff, weather.hasLocation, settings.layout));
    const goesHome = $derived(wispAction(islandState, page) === "home");
    const musicOff = $derived(settings.pagesOff.includes("music"));

    function leaveSheet() {
        customizing = false;
        show(keyPages(shown).includes(returnPage) ? returnPage : "home");
    }

    function playGlance(note: OwnNote) {
        activeGlance = note;
        dispatch("glance");
        clearTimeout(glanceTimer);
        glanceTimer = window.setTimeout(() => {
            dispatch("glanceEnd");
            activeGlance = null;
        }, GLANCE_HOLD_MS);
    }

    function queueOrPlayGlance(note: OwnNote) {
        if (islandState === "rest" && !fullscreenHidden) {
            playGlance(note);
        } else {
            queuedGlance = { note, at: Date.now() };
        }
    }

    /** Folds first, so the test arrives the way any notification would. */
    function testNotification() {
        dispatch("close");
        window.setTimeout(async () => {
            if (await testNotice()) return;
            queueOrPlayGlance({ kind: "own", title: "Test not sent", detail: "Check Windows settings" });
        }, TEST_DELAY_MS);
    }

    /** A notification takes the Glance from Wisp's own note, which waits its turn again. */
    function syncNotice() {
        const up = notices.shown !== null;
        untrack(() => {
            if (!up) {
                if (islandState === "glance" && !activeGlance) dispatch("glanceEnd");
                return;
            }
            if (islandState === "open") return;
            if (activeGlance) {
                clearTimeout(glanceTimer);
                queuedGlance = { note: activeGlance, at: Date.now() };
                activeGlance = null;
            }
            dispatch("glance");
        });
    }

    let wasUpdating = false;
    /** An update takes the Glance until Wisp restarts; a failed one says so on the way out. */
    function syncUpdate() {
        const up = updating;
        untrack(() => {
            if (up === wasUpdating) return;
            wasUpdating = up;
            if (up) {
                void preloadPage("updating");
                dispatch("close");
                dispatch("glance");
                return;
            }
            if (islandState === "glance" && !notice && !activeGlance) dispatch("glanceEnd");
            if (updates.phase === "failed") {
                queueOrPlayGlance({ kind: "own", title: "Update failed", detail: "Retry in Settings" });
            }
        });
    }

    function announceUpdate() {
        untrack(() => {
            if (!updates.takeUpdated()) return;
            void preloadPage("notice");
            notices.announce(`Updated to ${__WISP_VERSION__}`, "Wisp restarted with the new version.");
        });
    }

    /** The eyes glance down at what just arrived. */
    function noticeArrived() {
        wispRef?.look(window.innerWidth / 2, 160);
        const timer = window.setTimeout(() => wispRef?.look(null), 1400);
        return () => clearTimeout(timer);
    }

    function pomodoroGlance(ev: PomodoroEvent): OwnNote {
        if (ev.finished === "focus") {
            const label = ev.next === "longBreak" ? `${ev.nextMinutes} min long break` : `${ev.nextMinutes} min break`;
            return { kind: "own", title: "Focus done", detail: label };
        }
        if (ev.finished === "shortBreak") {
            return { kind: "own", title: "Break done", detail: "Focus ready" };
        }
        return { kind: "own", title: "Cycle done", detail: `${ev.rounds} rounds` };
    }

    function playQueuedGlance() {
        // Anything that drops the island to Rest mid-update hands it straight back.
        if (islandState === "rest" && wasUpdating && updating) return dispatch("glance");
        if (islandState === "rest" && !fullscreenHidden && queuedGlance) {
            const item = queuedGlance;
            queuedGlance = null;
            if (doneIsFresh(item.at, Date.now())) {
                playGlance(item.note);
            }
        }
    }

    $effect(() => {
        const stopTimer = onTimerDone((minutes) =>
            queueOrPlayGlance({ kind: "own", title: "Timer done", detail: `${minutes} min` }),
        );
        const stopPomodoro = onPomodoroDone((ev) => queueOrPlayGlance(pomodoroGlance(ev)));
        return () => {
            stopTimer();
            stopPomodoro();
        };
    });

    const secondClock = $derived(
        needsSecond({
            timerRunning: timer.status() === "running",
            pomodoroRunning: pomodoro.status() === "running",
            stopwatchRunning: stopwatch.running,
            weatherLoading: weather.loadingSince !== null,
        }),
    );
    const moodNow = $derived(secondClock ? now("second") : now("minute"));

    const activity = $derived.by<PeekInput>(() => {
        const ms = moodNow.getTime();
        const timerStatus = timer.status(ms);
        const pomoStatus = pomodoro.status(ms);
        return {
            timer:
                timerStatus === "running" || timerStatus === "paused" ? { active: true, leftMs: timer.left(ms) } : null,
            pomodoro:
                pomoStatus === "running" || pomoStatus === "paused"
                    ? { active: true, leftMs: pomodoro.left(ms), phase: pomodoro.state.phase }
                    : null,
            stopwatch: stopwatch.running ? { running: true, elapsedMs: stopwatch.elapsed(ms) } : null,
            media:
                media.session && !musicOff
                    ? { playing: media.session.playing, title: media.session.title, coverUrl: media.coverUrl }
                    : null,
            weather: weather.data
                ? { temp: weather.temp(weather.data.current.temperature_2m), glyph: skyGlyph(weather.data, moodNow) }
                : null,
            now: moodNow,
        };
    });

    const liveData = $derived(islandState === "rest" && settings.live ? live(activity) : null);

    const target = $derived.by(() => {
        switch (islandState) {
            case "rest":
                return liveData ? wingsSize(liveWing) : NOTCH;
            case "peek":
                return wingsSize(peekWing);
            case "glance":
                if (notice) return { width: NOTICE.width, height: noticeHeight };
                return updating ? UPDATING : glanceSize(glanceText);
            case "open":
                return {
                    width: openWidth(settings.layout, page),
                    height: Math.max(NOTCH.height, openContentHeight),
                };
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

    // Beside a notification the eyes keep their rest size, on the line with the app and time.
    const ownGlance = $derived(islandState === "glance" && !notice);
    const wispScale = $derived(islandState === "open" ? 1 : ownGlance ? 0.72 : NOTCH.height / WISP_OPEN);
    const wispY = $derived(
        islandState === "open" ? 4 : ownGlance ? 2 - restLift(WISP_OPEN * 0.72) * 0.25 : -restLift(NOTCH.height),
    );

    const night = $derived(isNight(moodNow));
    const playing = $derived(media.session?.playing ?? false);
    const sleepTimes = $derived(sleepAt(night, playing));
    const idlePollMs = $derived(idleS >= sleepTimes.drowsy ? 5000 : 60_000);

    function pollIdle() {
        if (!settings.sleepWhenIdle || !settings.expressions) {
            idleS = 0;
            return;
        }
        let cancelled = false;
        const poll = async () => {
            const s = await idleSeconds();
            if (!cancelled) idleS = s;
        };
        void poll();
        const id = window.setInterval(() => void poll(), idlePollMs);
        return () => {
            cancelled = true;
            clearInterval(id);
        };
    }

    const baseMood = $derived(
        mood({
            expressions: settings.expressions,
            glance: islandState === "glance",
            notice: notice ? (notice.banner.hold ? "held" : "new") : null,
            night,
            idleS: islandState === "open" ? 0 : idleS,
            sleepWhenIdle: settings.sleepWhenIdle,
            timerRunning: timer.status(moodNow.getTime()) === "running",
            pomodoroPhase:
                pomodoro.status(moodNow.getTime()) === "running"
                    ? isBreakPhase(pomodoro.state.phase)
                        ? "break"
                        : "focus"
                    : null,
            stopwatchRunning: stopwatch.running,
            playing,
            loadingMs: weather.loadingSince === null ? null : moodNow.getTime() - weather.loadingSince,
            desktopTyping,
        }),
    );

    function cueWaking(prev: EmotionName, nextMood: EmotionName) {
        if (idleS >= 60 || nextMood === "asleep") return;
        if (prev === "asleep" && !reaction) cue(REACTIONS.wake());
        else if (prev === "drowsy") wispRef?.blink();
    }

    function onMoodChange(prev: EmotionName, nextMood: EmotionName) {
        cueWaking(prev, nextMood);
        const loaded = weather.loadingSince === null && weather.fetchedAt >= weather.lastLoadStart;
        if ((prev === "confused" || prev === "thinking") && loaded) cue(REACTIONS.relief());
    }

    function settleMood() {
        const m = baseMood;
        untrack(() => {
            if (m === shownMood) return;
            const show = () => {
                onMoodChange(shownMood, m);
                shownMood = m;
                moodAt = Date.now();
            };
            const wait = moodAt + MOOD_DWELL_MS - Date.now();
            if (wait <= 0) show();
            else dwellTimer = window.setTimeout(show, wait);
        });
        return () => clearTimeout(dwellTimer);
    }

    function cueMusicStart() {
        if (media.startedAt === null || musicOff) return;
        untrack(() => cue(REACTIONS.music(media.startGapMs)));
    }

    const tuningWisp = $derived(
        islandState === "open" && page === "settings" && (customizing || settingsSection === "wisp"),
    );
    const updateMood = $derived<EmotionName | null>(
        updating && islandState === "glance" && settings.expressions
            ? updates.phase === "restarting"
                ? "happy"
                : "focused"
            : null,
    );
    const emotion = $derived.by<EmotionName>(() => {
        const forced = previewEmotion ?? updateMood;
        if (forced) return forced;
        if (tuningWisp) return "content";
        if (settings.expressions && typing) return "thinking";
        return reaction ?? (settings.expressions ? heldEmotion : null) ?? shownMood;
    });

    // The cursor also wakes a sleepy Wisp, so it keeps streaming once idle; the shell slows its sampling when the pointer rests.
    const wantsCursor = $derived(
        settings.follow &&
            !(calmOverride ?? reducedMotion.current) &&
            !fullscreenHidden &&
            displayOn &&
            ((EMOTIONS[emotion].params.track ?? NEUTRAL.track) > 0 || idleS >= sleepTimes.drowsy),
    );

    const dozed = $derived(emotion === "asleep" && (idleS >= sleepTimes.asleep + DOZE_AFTER_S || !displayOn));
    const peekData = $derived(islandState === "peek" ? peekRight(activity) : null);

    const openShellWidth = $derived(openWidth(settings.layout, page));

    function dispatch(event: IslandEvent) {
        const prev = islandState;
        const nextState = next(islandState, event);
        if (nextState === prev) return;
        islandState = nextState;
        notices.setOpen(nextState === "open");
        if (prev === "open" && nextState !== "open") {
            updates.setOpen(false);
            closedAt = Date.now();
            clearTimeout(openRefreshTimer);
            openMeasured = false;
            // Keep the open shell mounted until the fold settles so Close has zero Frame-0 DOM teardown stall.
            closingOpen = true;
            clearTimeout(closeUnmountTimer);
            closeUnmountTimer = window.setTimeout(() => (closingOpen = false), CLOSE_UNMOUNT_FALLBACK_MS);
            holdFocus(false);
            openLocationSearch = false;
            clearTyping();
            feel(null);
            if (isSheet(page)) leaveSheet();
        }
        if (nextState === "open") {
            updates.setOpen(true);
            account.opened();
            clearTimeout(closeUnmountTimer);
            const wasClosing = closingOpen;
            closingOpen = false;
            openMeasured = wasClosing;
            void preloadPage(page);
            clearTimeout(openRefreshTimer);
            openRefreshTimer = window.setTimeout(() => {
                if (islandState !== "open") return;
                weather.refreshIfNeeded();
                void backdropState().then(applyBackdrop);
            }, OPEN_REFRESH_DELAY_MS);
            cue(REACTIONS.open(closedAt === null ? null : Date.now() - closedAt));
        }
        playQueuedGlance();
    }

    updates.check();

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
    function syncWatchOutside() {
        watchOutside(isOpen);
    }
    $effect(() =>
        onOutside(() => {
            closedOutsideAt = Date.now();
            dispatch("close");
        }),
    );

    $effect(() =>
        onToggle((keyboard) => {
            if (islandState === "rest" && Date.now() - closedOutsideAt < OUTSIDE_GRACE_MS) return;
            void handleToggle(keyboard);
        }),
    );

    function onEnterRest() {
        wispRef?.perk();
        notices.busy("pointer", true);
        if (islandState !== "rest") return;
        clearTimeout(hoverTimer);
        hoverTimer = window.setTimeout(() => dispatch("hover"), HOVER_DELAY_MS);
    }

    let suppressNextClick = false;

    // Opening on pointerdown avoids missed clicks while the island is still expanding from hover.
    function onGlassPointerDown(event: PointerEvent) {
        if (islandState === "open" || event.button !== 0) return;
        suppressNextClick = true;
        const clear = () => window.setTimeout(() => (suppressNextClick = false), 0);
        window.addEventListener("pointerup", clear, { once: true });
        window.addEventListener("pointercancel", clear, { once: true });
        void handleToggle(false);
    }

    function onWispClick() {
        if (suppressNextClick) {
            suppressNextClick = false;
            return;
        }
        if (wispAction(islandState, page) === "home") navigate("home");
        else void handleToggle(false);
    }

    function onLeaveIsland() {
        clearTimeout(hoverTimer);
        notices.busy("pointer", false);
        if (islandState === "peek") dispatch("leave");
    }

    function measureOpen(el: HTMLDivElement) {
        const update = () => {
            if (islandState !== "open") return;
            const h = el.offsetHeight;
            if (h > 0) {
                openContentHeight = h;
                openMeasured = true;
            }
        };
        update();
        const ro = new ResizeObserver(update);
        ro.observe(el);
        return () => ro.disconnect();
    }

    function settle(event: TransitionEvent & { currentTarget: HTMLElement }) {
        if (event.target !== event.currentTarget) return;
        const el = event.currentTarget;
        if (Math.abs(el.offsetWidth - target.width) <= 2 && Math.abs(el.offsetHeight - target.height) <= 2) {
            held = { width: target.width, height: target.height };
            if (closingOpen && islandState !== "open") {
                clearTimeout(closeUnmountTimer);
                closingOpen = false;
            }
        }
    }

    function navigate(nextPage: Page) {
        if (isSheet(nextPage) && !isSheet(page)) returnPage = page;
        if (nextPage !== "settings") openLocationSearch = false;
        customizing = false;
        clearTyping();
        feel(null);
        if (nextPage === "weather" && weather.data && !weather.isStale()) {
            const phase = wmo(weather.data.current.weather_code).phase;
            const r = REACTIONS.weatherOpen(phase, weatherOpenedAt === null ? null : Date.now() - weatherOpenedAt);
            if (r) weatherOpenedAt = Date.now();
            cue(r);
        }
        show(nextPage);
    }

    function openClock(tool: ClockTool) {
        clockTool = tool;
        navigate("clock");
    }

    function openLocationInSettings() {
        if (!isSheet(page)) returnPage = page;
        settingsSection = "privacy";
        customizing = false;
        openLocationSearch = true;
        show("settings");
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

    const look = (x: number | null, y?: number) => wispRef?.look(x, y);

    function escape() {
        clearTyping();
        if (!isSheet(page)) return dispatch("close");
        if (customizing) {
            customizing = false;
            return;
        }
        leaveSheet();
        openLocationSearch = false;
    }

    function jumpToPage(key: string) {
        const targetPage = keyPages(shown)[Number(key) - 1];
        if (targetPage) navigate(targetPage);
    }

    function onKeyDown(e: KeyboardEvent) {
        if (islandState !== "open" || e.defaultPrevented) return;
        if (e.key === "Escape") return escape();
        if (!isTextInput(e.target)) jumpToPage(e.key);
        else if (e.key === "Enter") clearTyping();
    }
</script>

<svelte:window onkeydown={onKeyDown} />

<main
    class="flex shrink-0 justify-center"
    style:width="{stage.width}px"
    style:height="{stage.height}px"
    {@attach fitWindow}
    {@attach syncStage}
    {@attach syncCalm}
    {@attach syncHideFullscreen}
    {@attach syncAccent}
    {@attach syncBackdrop}
    {@attach syncFollow}
    {@attach syncWatchTyping}
    {@attach syncWatchOutside}
    {@attach syncUse}
    {@attach syncNotice}
    {@attach syncUpdate}
    {@attach announceUpdate}
    {@attach pollIdle}
    {@attach settleMood}
    {@attach cueMusicStart}
    {@attach warmFirstOpen}
>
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
        style:--glass-glow={
            notice?.banner.notice.hue ? `color-mix(in oklab, ${notice.banner.notice.hue} 34%, transparent)` : undefined
        }
        onpointerenter={onEnterRest}
        onpointerleave={onLeaveIsland}
        onpointerdown={onGlassPointerDown}
        oninput={onIslandInput}
        onfocusout={onIslandFocusOut}
        ontransitionend={settle}
    >
        <Pressable
            class={["wisp-anchor", islandState === "open" && "is-open"]}
            style="transform: translateY({wispY}px) scale({wispScale})"
            aria-label={goesHome ? "Home" : islandState === "open" ? "Close Wisp" : "Open Wisp"}
            aria-expanded={islandState === "open"}
            onclick={onWispClick}
        >
            <Wisp
                bind:this={wispRef}
                {emotion}
                lod="full"
                mode={light.current ? "day" : "dark"}
                tint={settings.tint}
                base={settings.face}
                follow={settings.follow}
                calm={calmOverride}
                {dozed}
                paused={fullscreenHidden || !displayOn}
                class="h-16"
            />
            {#if goesHome}<span class="wisp-label">Home</span>{/if}
        </Pressable>

        {#if liveData}
            <Live live={liveData} onwing={(width) => (liveWing = width)} />
        {:else if islandState === "peek" && peekData}
            <Peek now={moodNow} fact={peekData} onwing={(width) => (peekWing = width)} />
        {:else if notice}
            <div class="notice-shell" bind:offsetHeight={noticeHeight} in:arrive|global>
                {#key notice.banner.notice.id}
                    <div {@attach noticeArrived}>
                        {#if pages.notice}<pages.notice shown={notice} />{/if}
                    </div>
                {/key}
            </div>
        {:else if islandState === "glance" && updating}
            {#if pages.updating}
                <pages.updating progress={updates.progress} />
            {/if}
            <div class="glance-line updating-line" role="status" in:arrive|global>Wisp is updating…</div>
        {:else if islandState === "glance" && activeGlance}
            <div class="glance-line" bind:offsetWidth={glanceText} in:arrive|global out:leave|global>
                {activeGlance.title} <span class="muted">· {activeGlance.detail}</span>
            </div>
        {/if}
        {#if islandState === "open" || closingOpen}
            <div
                class={["open-shell", closingOpen && "closing"]}
                style:width="{openShellWidth}px"
                aria-hidden={closingOpen || undefined}
                {@attach measureOpen}
            >
                {#if page === "home" && pages.home}
                    <pages.home
                        onnavigate={navigate}
                        onopenclock={openClock}
                        onopenlocation={openLocationInSettings}
                        onlook={look}
                    />
                {:else if page === "clock" && pages.clock}
                    <pages.clock
                        tool={clockTool}
                        ontool={(t) => (clockTool = t)}
                        onnavigate={navigate}
                        onopenlocation={openLocationInSettings}
                        onlook={look}
                        onblink={() => wispRef?.blink()}
                    />
                {:else if page === "weather" && pages.weather}
                    <pages.weather onnavigate={navigate} onlook={look} onfeel={feel} oncue={cue} />
                {:else if page === "music" && pages.music}
                    <pages.music onnavigate={navigate} onlook={look} onfeel={feel} />
                {:else if page === "finance" && pages.finance}
                    <pages.finance
                        onnavigate={navigate}
                        onlook={look}
                        onfeel={feel}
                        oncue={cue}
                        hidden={fullscreenHidden}
                    />
                {:else if page === "system" && pages.system}
                    <pages.system
                        onnavigate={navigate}
                        onclose={() => dispatch("close")}
                        onlook={look}
                        onfeel={feel}
                        oncue={cue}
                        hidden={fullscreenHidden}
                    />
                {:else if page === "notes" && pages.notes}
                    <pages.notes onnavigate={navigate} onlook={look} />
                {:else if page === "settings" && customizing && pages.customize}
                    <pages.customize ondone={() => (customizing = false)} onpreview={playPreview} />
                {:else if page === "settings" && !customizing && pages.settings}
                    <pages.settings
                        oncustomize={startCustomizing}
                        ontest={testNotification}
                        section={settingsSection}
                        onsection={(s) => (settingsSection = s)}
                        ondone={leaveSheet}
                        onpreview={playPreview}
                        initialSearch={openLocationSearch}
                    />
                {:else if page === "notifications" && pages.notifications}
                    <pages.notifications
                        onnavigate={(to) => (to === "notifications" ? leaveSheet() : navigate(to))}
                        onlook={look}
                        onclose={() => dispatch("close")}
                    />
                {:else if page === "profile" && pages.profile}
                    <pages.profile ondone={leaveSheet} onfeel={feel} oncue={cue} />
                {/if}
            </div>
        {/if}
        {#if islandState === "open" && page !== "notifications" && notices.arrival && pages.arrival}
            <pages.arrival banner={notices.arrival} onopen={() => navigate("notifications")} />
        {/if}
    </div>
    <div class="sr-only" role="status">
        {#if spoken}
            {spoken.app}: {spoken.title}. {settings.noticeText && notices.shown ? spoken.body : ""}
        {/if}
    </div>
</main>

<style>
    .island {
        contain: layout style;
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

    :global(.pressable.wisp-anchor) {
        position: absolute;
        top: 0;
        left: 50%;
        translate: -50% 0;
        transform-origin: top center;
        z-index: 3;
        display: grid;
        place-items: center;
        cursor: pointer;
        border-radius: var(--r-card);
        transition: transform 420ms var(--ease-fold);
    }

    .wisp-label {
        position: absolute;
        top: 100%;
        left: 50%;
        translate: -50% 0;
        padding: 0 4px;
        font: 500 var(--t-sm)/1 var(--font-display);
        color: var(--ink);
        white-space: nowrap;
        pointer-events: none;
        opacity: 0;
        transition: opacity 260ms ease-out 80ms;
    }

    :global(.wisp-anchor:hover) .wisp-label,
    :global(.wisp-anchor:focus-visible) .wisp-label {
        opacity: 1;
    }

    .island.open :global(.wisp-anchor) {
        transition: transform 520ms var(--ease-unfold);
    }

    .notice-shell {
        position: absolute;
        top: 0;
        left: 50%;
        translate: -50% 0;
        width: 460px;
    }

    .glance-line {
        position: absolute;
        bottom: 12px;
        font-size: var(--t-sm);
        white-space: nowrap;
        color: var(--ink);
    }

    .glance-line.updating-line {
        bottom: 20px;
    }

    .glance-line .muted {
        color: var(--ink-muted);
    }

    .open-shell {
        flex: none;
        contain: layout style;
        transform: translateZ(0);
        transition: opacity 150ms ease-out;
    }

    .open-shell.closing {
        position: absolute;
        top: 0;
        left: 50%;
        translate: -50% 0;
        opacity: 0;
        pointer-events: none;
    }

    @media (prefers-reduced-motion: reduce) {
        .island,
        .island.open,
        :global(.pressable.wisp-anchor),
        .wisp-label,
        .island.open :global(.wisp-anchor),
        .open-shell {
            transition: var(--still);
        }
    }

    :global(:root[data-calm="true"]) .island,
    :global(:root[data-calm="true"]) .island.open,
    :global(:root[data-calm="true"]) :global(.pressable.wisp-anchor),
    :global(:root[data-calm="true"]) .wisp-label,
    :global(:root[data-calm="true"]) .island.open :global(.wisp-anchor),
    :global(:root[data-calm="true"]) .open-shell {
        transition: var(--still);
    }
</style>
