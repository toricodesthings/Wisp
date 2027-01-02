<script lang="ts">
    import { untrack, type Component, type Snippet } from "svelte";
    import { createLogger, isAbortError } from "../log.ts";
    import { MODULE_TABS } from "../island/modules.ts";
    import { NAV_SLOTS } from "../island/notch.ts";
    import Shelf from "../island/Shelf.svelte";
    import { shownModules, splitNav } from "../island/state.ts";
    import { move } from "../modules/order.ts";
    import { TINTS } from "../mascot/rig.ts";
    import type { TempUnit } from "../modules/weather.ts";
    import { spotify } from "../modules/spotify.svelte.ts";
    import { sensors } from "../modules/system.svelte.ts";
    import { refresh, turnOn } from "../modules/noticesActions.ts";
    import { notices } from "../modules/notices.svelte.ts";
    import type { UpdatePhase } from "../modules/update.ts";
    import { updates } from "../modules/update.svelte.ts";
    import { weather } from "../modules/weather.svelte.ts";
    import { openNoticeSettings } from "../platform/notices.ts";
    import { autostart, holdFocus, quitApp } from "../platform/window.ts";
    import {
        CURRENCIES,
        type Calm,
        type ClockFace,
        type CurrencyCode,
        type GlassMode,
        type Layout,
        type LyricsMode,
        type ModuleId,
        type Place,
        type PreviewKind,
        type SettingsSection,
    } from "../settings.ts";
    import { reset as resetSettings, settings } from "../settings.svelte.ts";
    import { resolveHourFormat, type HourFormat } from "../time.ts";
    import Group from "../ui/Group.svelte";
    import Icon from "../ui/Icon.svelte";
    import type { IconName } from "../ui/icons.ts";
    import Menu from "../ui/Menu.svelte";
    import PrefRow from "../ui/PrefRow.svelte";
    import Button from "../ui/primitives/Button.svelte";
    import Segmented from "../ui/primitives/Segmented.svelte";
    import Skeleton from "../ui/primitives/Skeleton.svelte";
    import Search from "../ui/primitives/Search.svelte";

    type Props = {
        section: SettingsSection;
        onsection: (section: SettingsSection) => void;
        ondone: () => void;
        onpreview: (kind: PreviewKind) => void;
        oncustomize: () => void;
        ontest: () => void;
        initialSearch?: boolean;
    };
    let { section, onsection, ondone, onpreview, oncustomize, ontest, initialSearch = false }: Props = $props();

    const layout = $derived(settings.layout);
    let removeError = $state<string | null>(null);

    async function removeSensors() {
        const failed = await sensors.remove();
        removeError = failed && failed !== "declined" ? `Couldn't remove it: ${failed}.` : null;
    }
    const SECTIONS: { id: SettingsSection; label: string; icon: IconName }[] = [
        { id: "general", label: "General", icon: "cog" },
        { id: "pages", label: "Pages", icon: "board" },
        { id: "wisp", label: "Wisp", icon: "eyes" },
        { id: "appearance", label: "Appearance", icon: "sun" },
        { id: "privacy", label: "Privacy", icon: "key" },
        { id: "about", label: "About", icon: "info" },
        ...(import.meta.env.DEV ? [{ id: "dev" as const, label: "Dev", icon: "terminal" as const }] : []),
    ];

    let DevTab = $state<Component<{ layout: Layout }> | null>(null);
    function loadDevTab() {
        if (!import.meta.env.DEV || DevTab) return;
        void import("../dev/DevTab.svelte").then((m) => {
            DevTab = m.default;
        });
    }

    type LocationMode = "auto" | "manual" | "off";
    const LOCATION_MODES: { id: LocationMode; label: string }[] = [
        { id: "auto", label: "Windows location" },
        { id: "manual", label: "Manual" },
        { id: "off", label: "Off" },
    ];
    const LYRICS: { id: LyricsMode; label: string }[] = [
        { id: "ask", label: "Ask" },
        { id: "on", label: "On" },
        { id: "off", label: "Off" },
    ];
    const UNITS: { id: TempUnit; label: string }[] = [
        { id: "celsius", label: "°C" },
        { id: "fahrenheit", label: "°F" },
    ];
    const LAYOUTS: { id: Layout; label: string }[] = [
        { id: "horizon", label: "Horizon" },
        { id: "vertical", label: "Vertical" },
    ];
    const GLASS_MODES: { id: GlassMode; label: string }[] = [
        { id: "mica", label: "Mica" },
        { id: "solid", label: "Solid" },
    ];
    const CLOCK_FACES: { id: ClockFace; label: string }[] = [
        { id: "digital", label: "Digital" },
        { id: "analog", label: "Analog" },
    ];
    const CLOCK_FORMATS: { id: HourFormat; label: string }[] = [
        { id: "12h", label: "12-hour" },
        { id: "24h", label: "24-hour" },
    ];

    const activeHourFormat = $derived(resolveHourFormat(settings.clockFormat));

    let startWithWindows = $state(false);
    let undoReset = $state<(() => void) | null>(null);
    let undoTimer = 0;
    let calmMenuOpen = $state(false);
    let currencyMenuOpen = $state(false);
    let searchingPlace = $state(untrack(() => initialSearch));
    let query = $state("");
    let results = $state<Place[]>([]);
    let placeSearching = $state(false);

    const locationMode = $derived<LocationMode>(
        searchingPlace
            ? "manual"
            : settings.weather === "off"
              ? "off"
              : settings.place !== null
                ? "manual"
                : settings.weather === "on"
                  ? "auto"
                  : "off",
    );

    void autostart().then((v) => (startWithWindows = v));

    function focusOnMount(el: HTMLInputElement) {
        holdFocus(true);
        el.focus();
        return () => holdFocus(false);
    }

    const log = createLogger("settings");

    function searchPlaces() {
        const q = query.trim();
        if (q.length < 2) {
            results = [];
            return;
        }
        const ctrl = new AbortController();
        const id = window.setTimeout(async () => {
            placeSearching = true;
            const started = performance.now();
            try {
                const url = `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(q)}&count=5`;
                const res = await fetch(url, { signal: ctrl.signal });
                const ms = Math.round(performance.now() - started);
                if (!res.ok) {
                    log.warn("Open-Meteo geocoding failed", { service: "open-meteo-geo", status: res.status, ms });
                    return;
                }
                const data = (await res.json()) as {
                    results?: {
                        name: string;
                        admin1?: string;
                        country?: string;
                        latitude: number;
                        longitude: number;
                    }[];
                };
                results = (data.results ?? []).map((r) => ({
                    name: [r.name, r.admin1, r.country].filter(Boolean).join(", "),
                    lat: r.latitude,
                    lon: r.longitude,
                }));
                log.ext("open-meteo-geo", "GET search", { status: res.status, count: results.length, ms });
            } catch (err) {
                if (!isAbortError(err)) {
                    const ms = Math.round(performance.now() - started);
                    log.error("Open-Meteo geocoding request failed", err, { service: "open-meteo-geo", ms });
                }
            } finally {
                if (!ctrl.signal.aborted) placeSearching = false;
            }
        }, 250);
        return () => {
            placeSearching = false;
            clearTimeout(id);
            ctrl.abort();
        };
    }

    async function toggleAutostart() {
        startWithWindows = await autostart(!startWithWindows);
    }

    function triggerReset() {
        clearTimeout(undoTimer);
        undoReset = resetSettings();
        undoTimer = window.setTimeout(() => {
            undoReset = null;
        }, 5000);
    }

    function performUndo() {
        clearTimeout(undoTimer);
        undoReset?.();
        undoReset = null;
    }

    function pickPlace(place: Place) {
        settings.place = place;
        settings.weather = "on";
        searchingPlace = false;
        query = "";
        results = [];
    }

    function setLocationMode(mode: LocationMode) {
        query = "";
        results = [];
        if (mode === "auto") {
            searchingPlace = false;
            settings.place = null;
            settings.weather = "on";
        } else if (mode === "manual") {
            if (settings.place) {
                searchingPlace = false;
                settings.weather = "on";
            } else {
                searchingPlace = true;
            }
        } else {
            searchingPlace = false;
            settings.weather = "off";
        }
    }

    const nav = $derived(
        splitNav(shownModules(settings.pageOrder, settings.pagesOff, weather.hasLocation, layout), NAV_SLOTS[layout]),
    );

    function pageNote(id: ModuleId): string {
        if (layout === "vertical" && id !== "clock") return "Horizon only";
        if (nav.bar.includes(id)) return "On the bar";
        return nav.more.includes(id) ? "In More" : "Off";
    }

    function pageOn(id: ModuleId): boolean {
        return id === "weather" ? settings.weather === "on" : !settings.pagesOff.includes(id);
    }

    function togglePage(id: ModuleId) {
        if (id === "weather") setLocationMode(settings.weather === "on" ? "off" : settings.place ? "manual" : "auto");
        else {
            settings.pagesOff = settings.pagesOff.includes(id)
                ? settings.pagesOff.filter((x) => x !== id)
                : [...settings.pagesOff, id];
        }
    }

    const UPDATE_NOTES: Record<UpdatePhase, string> = {
        idle: "Checks GitHub whenever Wisp opens",
        checking: "Checking GitHub",
        current: "Wisp is up to date",
        available: "A new version is ready",
        installing: "Downloading, then Wisp restarts",
        restarting: "Restarting Wisp",
        ready: "A new version is ready",
        failed: "Couldn't update just now",
    };

    const CALM_LABELS: Record<Calm, string> = {
        system: "Match Windows",
        on: "On",
        off: "Off",
    };
</script>

{#snippet group(label: string, content: Snippet, note?: string)}
    <Group {label} {note}>{@render content()}</Group>
{/snippet}

{#snippet toggleRow(title: string, subtitle: string, checked: boolean, onclick: () => void)}
    <PrefRow {title} {subtitle} {checked} ontoggle={onclick} />
{/snippet}

<Shelf {layout} page="settings" onnavigate={() => ondone()}>
    {#snippet headerLeft()}
        <span class="title">Settings</span>
    {/snippet}

    {#snippet headerRight()}
        <Button size="sm" onclick={ondone}>
            <Icon name="check" size={14} />
            <span>Done</span>
        </Button>
    {/snippet}

    {#snippet body()}
        <div class="sections-wrap">
            <Segmented
                items={SECTIONS}
                value={section}
                label="Settings sections"
                compact={layout === "vertical"}
                onchange={(id) => {
                    searchingPlace = false;
                    onsection(id);
                }}
            />
        </div>

        {#key section}
            <div class={["prefs scroll-thin fade-in", layout]}>
                {#if section === "general"}
                    {#snippet systemGroup()}
                        {@render toggleRow("Start with Windows", "", startWithWindows, () => void toggleAutostart())}

                        <div class="row pref-row">
                            <div class="min-w-0">
                                <div class="t">Open Wisp</div>
                                <div class="s">
                                    {layout === "horizon"
                                        ? "Click the notch, the tray icon, or press"
                                        : "Notch, tray icon, or"}
                                </div>
                            </div>
                            <span class="keys"><kbd>Ctrl</kbd> <kbd>Alt</kbd> <kbd>Space</kbd></span>
                        </div>
                    {/snippet}
                    {@render group("System", systemGroup)}

                    {#snippet islandGroup()}
                        {@render toggleRow(
                            "Hide during fullscreen",
                            layout === "horizon"
                                ? "Games and videos keep the whole screen"
                                : "Games and videos keep the screen",
                            settings.hideFullscreen,
                            () => (settings.hideFullscreen = !settings.hideFullscreen),
                        )}

                        {@render toggleRow(
                            "Live in the notch",
                            layout === "horizon"
                                ? "Timer, stopwatch and music stay in view"
                                : "Timer, stopwatch, music",
                            settings.live,
                            () => (settings.live = !settings.live),
                        )}
                    {/snippet}
                    {@render group("Island", islandGroup)}

                    {#snippet noticeGroup()}
                        {@render toggleRow(
                            "Show in Wisp",
                            notices.access === "denied"
                                ? "Turned off for Wisp in Windows"
                                : "Windows notifications arrive at the top",
                            settings.notifications === "on",
                            () => (settings.notifications === "on" ? (settings.notifications = "off") : void turnOn()),
                        )}

                        {@render toggleRow(
                            "Show message text",
                            layout === "horizon" ? "Off shows only who it is from" : "Off shows only the sender",
                            settings.noticeText,
                            () => (settings.noticeText = !settings.noticeText),
                        )}

                        {#if notices.access === "denied"}
                            <PrefRow title="Windows notification settings" onclick={() => void openNoticeSettings()}>
                                <Icon name="chevron" size={16} />
                            </PrefRow>
                        {/if}

                        {#if notices.access !== "unsupported"}
                            <PrefRow title="Test notification" subtitle="Closes Wisp, then sends one in 2 seconds">
                                <Button size="chip" onclick={ontest}>Send test</Button>
                            </PrefRow>
                        {/if}
                    {/snippet}
                    <div class="contents" {@attach () => void refresh()}>
                        {@render group("Notifications", noticeGroup)}
                    </div>

                    {#snippet resetGroup()}
                        {#if undoReset}
                            <PrefRow title="Settings reset">
                                <Button size="chip" variant="lit" onclick={performUndo}>Undo</Button>
                            </PrefRow>
                        {:else}
                            <PrefRow title="Reset to defaults" onclick={triggerReset}>
                                <Icon name="chevron" size={16} />
                            </PrefRow>
                        {/if}
                    {/snippet}
                    {@render group("", resetGroup)}
                {:else if section === "pages"}
                    {#snippet pagesGroup()}
                        {#each settings.pageOrder as id, i (id)}
                            {const tab = $derived(MODULE_TABS[id])}
                            <PrefRow
                                title={tab.label}
                                subtitle={pageNote(id)}
                                checked={pageOn(id)}
                                ontoggle={id === "clock" ? undefined : () => togglePage(id)}
                            >
                                {#snippet leading()}
                                    <Icon name={tab.icon} size={18} />
                                {/snippet}
                                <Button
                                    size={28}
                                    aria-label="Move {tab.label} up"
                                    disabled={i === 0}
                                    onclick={() => (settings.pageOrder = move(settings.pageOrder, i, i - 1))}
                                >
                                    <Icon name="up" size={16} />
                                </Button>
                                <Button
                                    size={28}
                                    aria-label="Move {tab.label} down"
                                    disabled={i === settings.pageOrder.length - 1}
                                    onclick={() => (settings.pageOrder = move(settings.pageOrder, i, i + 1))}
                                >
                                    <Icon name="down" size={16} />
                                </Button>
                                {#if id === "clock"}
                                    <span class="switch-gap" aria-hidden="true"></span>
                                {/if}
                            </PrefRow>
                        {/each}
                    {/snippet}
                    {@render group("", pagesGroup)}
                {:else if section === "wisp"}
                    {#snippet eyesGroup()}
                        <PrefRow
                            title="Customize"
                            subtitle="{TINTS[settings.tint].label} eyes · face shape and expressions"
                            onclick={oncustomize}
                        >
                            <Icon name="chevron" size={16} />
                        </PrefRow>
                    {/snippet}
                    {@render group("", eyesGroup)}

                    {#snippet behaviourGroup()}
                        {@render toggleRow(
                            "Follow your pointer",
                            layout === "horizon"
                                ? "The eyes watch your pointer across the screen"
                                : "Eyes look where you point",
                            settings.follow,
                            () => {
                                settings.follow = !settings.follow;
                                onpreview("follow");
                            },
                        )}

                        {@render toggleRow(
                            "Expressions",
                            layout === "horizon" ? "Reacts to you, music, timers and loading" : "You, music, timers",
                            settings.expressions,
                            () => {
                                settings.expressions = !settings.expressions;
                                onpreview("expressions");
                            },
                        )}

                        {@render toggleRow(
                            "Sleep when idle",
                            layout === "horizon"
                                ? "Dozes when you step away, sooner at night"
                                : "Dozes when you're away",
                            settings.sleepWhenIdle,
                            () => {
                                settings.sleepWhenIdle = !settings.sleepWhenIdle;
                                onpreview("sleep");
                            },
                        )}

                        <div class="row pref-row relative">
                            <div class="min-w-0">
                                <div class="t">Calm motion</div>
                                <div class="s">Fewer blinks, no tracking</div>
                            </div>
                            <div class="relative">
                                <Button
                                    size="chip"
                                    aria-haspopup="menu"
                                    aria-expanded={calmMenuOpen}
                                    onclick={() => (calmMenuOpen = !calmMenuOpen)}
                                >
                                    <span>{CALM_LABELS[settings.calm]}</span>
                                    <Icon name="down" size={14} />
                                </Button>
                                {#if calmMenuOpen}
                                    <Menu
                                        items={[
                                            { id: "system", label: "Match Windows" },
                                            { id: "on", label: "On" },
                                            { id: "off", label: "Off" },
                                        ]}
                                        current={settings.calm}
                                        align="end"
                                        onpick={(id) => {
                                            settings.calm = id as Calm;
                                            onpreview("calm");
                                        }}
                                        onclose={() => (calmMenuOpen = false)}
                                    />
                                {/if}
                            </div>
                        </div>
                    {/snippet}
                    {@render group("Behaviour", behaviourGroup)}
                {:else if section === "appearance"}
                    {#snippet layoutGroup()}
                        <div class="row pref-row">
                            <div class="min-w-0">
                                <div class="t">Layout</div>
                                <div class="s">Wide bar or compact column</div>
                            </div>
                            <Segmented
                                items={LAYOUTS}
                                value={settings.layout}
                                label="Layout"
                                onchange={(next) => (settings.layout = next)}
                            />
                        </div>
                        <div class="row pref-row">
                            <div class="min-w-0"><div class="t">Glass</div></div>
                            <Segmented
                                items={GLASS_MODES}
                                value={settings.glass}
                                label="Glass"
                                onchange={(g) => (settings.glass = g)}
                            />
                        </div>
                    {/snippet}
                    {@render group("", layoutGroup)}

                    {#snippet clockGroup()}
                        <div class="row pref-row">
                            <div class="min-w-0"><div class="t">Clock face</div></div>
                            <Segmented
                                items={CLOCK_FACES}
                                value={settings.clockFace}
                                label="Clock face"
                                onchange={(face) => (settings.clockFace = face)}
                            />
                        </div>

                        <div class="row pref-row">
                            <div class="min-w-0"><div class="t">Time format</div></div>
                            <Segmented
                                items={CLOCK_FORMATS}
                                value={activeHourFormat}
                                label="Time format"
                                onchange={(fmt) => (settings.clockFormat = fmt)}
                            />
                        </div>
                    {/snippet}
                    {@render group("Clock", clockGroup)}

                    {#snippet unitsGroup()}
                        {#if settings.weather !== "off"}
                            <div class="row pref-row">
                                <div class="min-w-0"><div class="t">Temperature</div></div>
                                <Segmented
                                    items={UNITS}
                                    value={weather.unit}
                                    label="Temperature unit"
                                    onchange={(unit) => (settings.tempUnit = unit)}
                                />
                            </div>
                        {/if}
                        <div class="row pref-row relative">
                            <div class="min-w-0"><div class="t">Currency</div></div>
                            <div class="relative">
                                <Button
                                    size="chip"
                                    aria-haspopup="menu"
                                    aria-expanded={currencyMenuOpen}
                                    onclick={() => (currencyMenuOpen = !currencyMenuOpen)}
                                >
                                    <span>{settings.currency}</span>
                                    <Icon name="down" size={14} />
                                </Button>
                                {#if currencyMenuOpen}
                                    <Menu
                                        items={CURRENCIES.map((c) => ({ id: c, label: c }))}
                                        current={settings.currency}
                                        align="end"
                                        onpick={(id) => (settings.currency = id as CurrencyCode)}
                                        onclose={() => (currencyMenuOpen = false)}
                                    />
                                {/if}
                            </div>
                        </div>
                    {/snippet}
                    {@render group("Units", unitsGroup)}
                {:else if section === "privacy"}
                    {#snippet sensorGroup()}
                        {@render toggleRow(
                            "CPU temperature",
                            "Read through PawnIO while the System page is open",
                            settings.cpuTemperature,
                            () => (settings.cpuTemperature = !settings.cpuTemperature),
                        )}
                        <div class="row pref-row">
                            <div class="min-w-0">
                                <div class="t">Sensor service</div>
                                <div class="s">
                                    {sensors.status.pawnioByWisp
                                        ? "Wisp sensor service and PawnIO driver · Installed by Wisp"
                                        : "Wisp sensor service · PawnIO came from another app and stays"}
                                </div>
                            </div>
                            <Button size="chip" onclick={removeSensors}>Remove</Button>
                        </div>
                    {/snippet}
                    <div class="contents" {@attach () => void sensors.refresh()}>
                        {#if sensors.status.service}
                            {@render group(
                                "System",
                                sensorGroup,
                                removeError ??
                                    "Reads temperature sensors only. Removing asks Windows for approval once; turning it off doesn't.",
                            )}
                        {/if}
                    </div>
                    {#snippet locationGroup()}
                        <div class="row pref-row location-row">
                            <div class="min-w-0">
                                <div class="t">Weather location</div>
                                <div class="s">
                                    {locationMode === "off"
                                        ? "Off"
                                        : locationMode === "auto"
                                          ? "Uses Windows location"
                                          : (settings.place?.name ?? "Enter a city below")}
                                </div>
                            </div>
                            <Segmented
                                items={LOCATION_MODES}
                                value={locationMode}
                                label="Weather location"
                                onchange={setLocationMode}
                            />
                        </div>
                        {#if locationMode === "manual"}
                            {#if searchingPlace || !settings.place}
                                <div class="search-row">
                                    <Search
                                        bind:value={query}
                                        placeholder="Search city or region"
                                        label="Search city or region"
                                        onpointerdown={() => holdFocus(true)}
                                        onkeydown={(e) => {
                                            if (e.key === "Escape") {
                                                e.stopPropagation();
                                                searchingPlace = false;
                                            }
                                        }}
                                        {@attach focusOnMount}
                                        {@attach searchPlaces}
                                    />
                                    {#if settings.place}
                                        <Button size="chip" onclick={() => (searchingPlace = false)}>Cancel</Button>
                                    {/if}
                                </div>
                                {#if placeSearching && results.length === 0}
                                    <div role="status" aria-label="Loading places">
                                        {#each ["60%", "45%", "70%"] as w (w)}
                                            <div class="row pref-row">
                                                <div class="t"><Skeleton {w} /></div>
                                            </div>
                                        {/each}
                                    </div>
                                {/if}
                                {#each results as place (place.name + place.lat)}
                                    <PrefRow title={place.name} onclick={() => pickPlace(place)} />
                                {/each}
                            {:else}
                                <div class="row pref-row">
                                    <div class="min-w-0">
                                        <div class="t truncate">{settings.place.name}</div>
                                        <div class="s">Saved city · no location permission needed</div>
                                    </div>
                                    <Button size="chip" onclick={() => (searchingPlace = true)}>Change</Button>
                                </div>
                            {/if}
                        {/if}
                    {/snippet}
                    {@render group(
                        "",
                        locationGroup,
                        "Used only for local weather and sunrise times. Manual lets you enter a city without Windows location permission.",
                    )}
                    {#snippet spotifyGroup()}
                        <div class="row pref-row" {@attach () => spotify.ensureStatus()}>
                            {#if spotify.connected && spotify.status?.avatarUrl}
                                <img class="avatar" src={spotify.status.avatarUrl} alt="" />
                            {:else}
                                <span class="avatar"><Icon name="spotify" size={18} /></span>
                            {/if}
                            <div class="min-w-0 flex-1">
                                <div class="t">Spotify</div>
                                <div class="s truncate">
                                    {spotify.connected
                                        ? spotify.status?.accountName || "Connected"
                                        : "Connect from the Music page"}
                                </div>
                            </div>
                            {#if spotify.connected}
                                <Button size="chip" onclick={() => void spotify.disconnect()}>Disconnect</Button>
                            {/if}
                        </div>
                    {/snippet}
                    {@render group(
                        "",
                        spotifyGroup,
                        "Your sign-in is kept in Windows Credential Manager. Reconnect any time from the Music page.",
                    )}

                    {#snippet lyricsGroup()}
                        <div class="row pref-row">
                            <div class="min-w-0">
                                <div class="t">Synced lyrics</div>
                                <div class="s">
                                    Looks up the playing song on LRCLIB and NetEase only while Lyrics is open
                                </div>
                            </div>
                            <Segmented
                                items={LYRICS}
                                value={settings.lyrics}
                                label="Synced lyrics"
                                onchange={(mode) => (settings.lyrics = mode)}
                            />
                        </div>
                    {/snippet}
                    {@render group("", lyricsGroup)}
                {:else if import.meta.env.DEV && section === "dev"}
                    <div class="contents" {@attach loadDevTab}>
                        {#if DevTab}
                            <DevTab {layout} />
                        {/if}
                    </div>
                {:else}
                    {#snippet aboutGroup()}
                        <div class="row pref-row">
                            <div class="t">Version</div>
                            <span class="version">{__WISP_VERSION__}</span>
                        </div>
                        <div class="row pref-row">
                            <div class="min-w-0">
                                <div class="t">Updates</div>
                                <div class="s" role="status">
                                    {updates.phase === "available" || updates.phase === "ready"
                                        ? `Version ${updates.version} is ready`
                                        : UPDATE_NOTES[updates.phase]}
                                </div>
                            </div>
                            {#if updates.phase === "available" || updates.phase === "ready"}
                                <Button size="chip" variant="lit" onclick={updates.install}>Install update</Button>
                            {:else}
                                <Button
                                    size="chip"
                                    disabled={["checking", "installing", "restarting"].includes(updates.phase)}
                                    onclick={updates.check}
                                >
                                    Check now
                                </Button>
                            {/if}
                        </div>
                        {@render toggleRow(
                            "Update automatically",
                            "Installs and restarts once Wisp is closed",
                            settings.autoUpdate,
                            () => (settings.autoUpdate = !settings.autoUpdate),
                        )}
                        <PrefRow title="Quit Wisp" onclick={() => void quitApp()}>
                            <Icon name="chevron" size={16} />
                        </PrefRow>
                    {/snippet}
                    <img class="logo" src="/wisp-logo.svg" alt="Wisp logo" width="96" height="96" />
                    {@render group("Wisp", aboutGroup)}
                {/if}
            </div>
        {/key}
    {/snippet}
</Shelf>

<style>
    .title {
        font: 550 var(--t-lg)/1 var(--font-display);
    }

    .sections-wrap {
        max-width: 100%;
        overflow-x: auto;
        scrollbar-width: none;
    }

    .prefs {
        margin-top: 16px;
        width: 100%;
        display: flex;
        flex-direction: column;
        gap: 16px;
        max-height: 420px;
    }

    .prefs.horizon {
        width: 560px;
    }

    .logo {
        align-self: center;
        flex: none;
    }

    .switch-gap {
        width: 40px;
        flex: none;
    }

    .keys {
        display: inline-flex;
        gap: 4px;
        flex: none;
    }

    .avatar {
        display: grid;
        place-items: center;
        flex: none;
        width: 36px;
        height: 36px;
        border-radius: 50%;
        object-fit: cover;
        background: var(--item);
        color: var(--ink-muted);
    }

    .version {
        font-size: var(--t-xs);
        color: var(--ink-muted);
        font-variant-numeric: tabular-nums;
    }

    .location-row {
        flex-wrap: wrap;
        row-gap: 8px;
    }

    .search-row {
        display: flex;
        align-items: center;
        gap: 8px;
        margin: 4px 0;
    }
</style>
