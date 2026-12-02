<script lang="ts">
    import { untrack, type Snippet } from "svelte";
    import { MediaQuery } from "svelte/reactivity";
    import { MODULE_TABS } from "../island/modules.ts";
    import { NAV_SLOTS } from "../island/notch.ts";
    import Shelf from "../island/Shelf.svelte";
    import { shownModules, splitNav } from "../island/state.ts";
    import { move } from "../modules/order.ts";
    import { TINTS } from "../mascot/rig.ts";
    import TintPicker from "../mascot/TintPicker.svelte";
    import type { TempUnit } from "../modules/weather.ts";
    import { spotify } from "../modules/spotify.svelte.ts";
    import { sensors } from "../modules/system.svelte.ts";
    import { weather } from "../modules/weather.svelte.ts";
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
    } from "../settings.ts";
    import { reset as resetSettings, settings } from "../settings.svelte.ts";
    import { resolveHourFormat, type HourFormat } from "../time.ts";
    import Icon from "../ui/Icon.svelte";
    import type { IconName } from "../ui/icons.ts";
    import Menu from "../ui/Menu.svelte";
    import Button from "../ui/primitives/Button.svelte";
    import Segmented from "../ui/primitives/Segmented.svelte";
    import Skeleton from "../ui/primitives/Skeleton.svelte";
    import Search from "../ui/Search.svelte";

    export type SettingsSection = "general" | "wisp" | "appearance" | "privacy" | "about";
    export type PreviewKind = "follow" | "expressions" | "sleep" | "calm" | "tint";

    type Props = {
        section: SettingsSection;
        onsection: (section: SettingsSection) => void;
        ondone: () => void;
        onpreview: (kind: PreviewKind) => void;
        initialSearch?: boolean;
    };
    let { section, onsection, ondone, onpreview, initialSearch = false }: Props = $props();

    const layout = $derived(settings.layout);
    let removeError = $state<string | null>(null);

    async function removeSensors() {
        const failed = await sensors.remove();
        removeError = failed && failed !== "declined" ? `Couldn't remove it: ${failed}.` : null;
    }
    const light = new MediaQuery("(prefers-color-scheme: light)");
    const SECTIONS: { id: SettingsSection; label: string; icon: IconName }[] = [
        { id: "general", label: "General", icon: "cog" },
        { id: "wisp", label: "Wisp", icon: "eyes" },
        { id: "appearance", label: "Appearance", icon: "sun" },
        { id: "privacy", label: "Privacy", icon: "key" },
        { id: "about", label: "About", icon: "info" },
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

    void autostart().then((v) => (startWithWindows = v));

    // Focus and search belong to the field, so they live on it: they start when it mounts and stop when it goes.
    function focusOnMount(el: HTMLInputElement) {
        holdFocus(true);
        el.focus();
        return () => holdFocus(false);
    }

    function searchPlaces() {
        const q = query.trim();
        if (q.length < 2) {
            results = [];
            return;
        }
        const ctrl = new AbortController();
        const id = window.setTimeout(async () => {
            placeSearching = true;
            try {
                const url = `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(q)}&count=5`;
                const res = await fetch(url, { signal: ctrl.signal });
                if (!res.ok) return;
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
            } catch {
                // Ignore aborted or failed search requests.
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

    function pickPlace(place: Place | null) {
        settings.place = place;
        settings.weather = "on";
        searchingPlace = false;
        query = "";
        results = [];
    }

    function toggleWeatherOnOff() {
        settings.weather = settings.weather === "off" ? "on" : "off";
        searchingPlace = false;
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
        if (id === "weather") toggleWeatherOnOff();
        else {
            settings.pagesOff = settings.pagesOff.includes(id)
                ? settings.pagesOff.filter((x) => x !== id)
                : [...settings.pagesOff, id];
        }
    }

    const CALM_LABELS: Record<Calm, string> = {
        system: "Match Windows",
        on: "On",
        off: "Off",
    };
</script>

{#snippet group(label: string, content: Snippet, note?: string)}
    <section class="group">
        {#if label}
            <h3 class="micro group-label">{label}</h3>
        {/if}
        <div class="group-card">
            {@render content()}
        </div>
        {#if note}
            <p class="group-note">{note}</p>
        {/if}
    </section>
{/snippet}

{#snippet toggleRow(title: string, subtitle: string, checked: boolean, onclick: () => void)}
    <div class="row pref-row">
        <div class="min-w-0">
            <div class="t">{title}</div>
            {#if subtitle}
                <div class="s">{subtitle}</div>
            {/if}
        </div>
        <button
            type="button"
            class="toggle cursor-pointer"
            role="switch"
            aria-label={title}
            aria-checked={checked}
            {onclick}
        ></button>
    </div>
{/snippet}

<Shelf {layout} page="settings" onnavigate={() => ondone()}>
    {#snippet headerLeft()}
        <span class="title">Settings</span>
    {/snippet}

    {#snippet headerRight()}
        <Button size="md" onclick={ondone}>Done</Button>
    {/snippet}

    {#snippet body()}
        <div class="mt-2.5">
            <Segmented
                items={SECTIONS}
                value={section}
                label="Settings sections"
                size={layout === "vertical" ? "xs" : "sm"}
                onchange={(id) => {
                    searchingPlace = false;
                    onsection(id);
                }}
            />
        </div>

        <div class={["prefs", layout]}>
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
                        layout === "horizon" ? "Timer, stopwatch and music stay in view" : "Timer, stopwatch, music",
                        settings.live,
                        () => (settings.live = !settings.live),
                    )}
                {/snippet}
                {@render group("Island", islandGroup)}

                {#snippet pagesGroup()}
                    {#each settings.pageOrder as id, i (id)}
                        {@const tab = MODULE_TABS[id]}
                        <div class="row pref-row">
                            <Icon name={tab.icon} size={18} />
                            <div class="min-w-0 flex-1">
                                <div class="t">{tab.label}</div>
                                <div class="s">{pageNote(id)}</div>
                            </div>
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
                            {:else}
                                <button
                                    type="button"
                                    class="toggle cursor-pointer"
                                    role="switch"
                                    aria-label={tab.label}
                                    aria-checked={pageOn(id)}
                                    onclick={() => togglePage(id)}
                                ></button>
                            {/if}
                        </div>
                    {/each}
                {/snippet}
                {@render group("Pages", pagesGroup)}

                {#snippet resetGroup()}
                    {#if undoReset}
                        <div class="row pref-row">
                            <div class="t">Settings reset</div>
                            <button type="button" class="undo-btn" onclick={performUndo}>Undo</button>
                        </div>
                    {:else}
                        <button type="button" class="row pref-row clickable" onclick={triggerReset}>
                            <div><div class="t">Reset to defaults</div></div>
                            <Icon name="chevron" size={16} />
                        </button>
                    {/if}
                {/snippet}
                {@render group("", resetGroup)}
            {:else if section === "wisp"}
                {#snippet eyesGroup()}
                    <div class="row pref-row">
                        <div class="min-w-0">
                            <div class="t">Eye colour</div>
                            <div class="s">
                                {TINTS[settings.tint].label}{settings.matchAccent ? " · accent matches" : ""}
                            </div>
                        </div>
                        <button
                            type="button"
                            class="toggle cursor-pointer"
                            role="switch"
                            aria-label="Match the accent colour to the eyes"
                            aria-checked={settings.matchAccent}
                            onclick={() => (settings.matchAccent = !settings.matchAccent)}
                        ></button>
                    </div>
                    <TintPicker
                        value={settings.tint}
                        mode={light.current ? "day" : "dark"}
                        onpick={(tint) => {
                            settings.tint = tint;
                            onpreview("tint");
                        }}
                    />
                {/snippet}
                {@render group("Eyes", eyesGroup)}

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
                        layout === "horizon" ? "Dozes when you step away, sooner at night" : "Dozes when you're away",
                        settings.sleepWhenIdle,
                        () => {
                            settings.sleepWhenIdle = !settings.sleepWhenIdle;
                            onpreview("sleep");
                        },
                    )}
                {/snippet}
                {@render group("Behaviour", behaviourGroup)}

                {#snippet motionGroup()}
                    <div class="row pref-row relative">
                        <div class="min-w-0">
                            <div class="t">Calm motion</div>
                            <div class="s">Fewer blinks, no tracking</div>
                        </div>
                        <div class="relative">
                            <button
                                type="button"
                                class="calm-btn"
                                aria-haspopup="menu"
                                aria-expanded={calmMenuOpen}
                                onclick={() => (calmMenuOpen = !calmMenuOpen)}
                            >
                                <span>{CALM_LABELS[settings.calm]}</span>
                                <Icon name="down" size={14} />
                            </button>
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
                {@render group("Motion", motionGroup)}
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
                {/snippet}
                {@render group("Layout", layoutGroup)}

                {#snippet surfaceGroup()}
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
                {@render group("Surface", surfaceGroup)}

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
                            <button
                                type="button"
                                class="calm-btn"
                                aria-haspopup="menu"
                                aria-expanded={currencyMenuOpen}
                                onclick={() => (currencyMenuOpen = !currencyMenuOpen)}
                            >
                                <span>{settings.currency}</span>
                                <Icon name="down" size={14} />
                            </button>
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
                    {#if searchingPlace}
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
                            <Button size="chip" onclick={() => (searchingPlace = false)}>Back</Button>
                        </div>
                        <button type="button" class="row pref-row clickable" onclick={() => pickPlace(null)}>
                            <div><div class="t">Use Windows location</div></div>
                        </button>
                        {#if placeSearching && results.length === 0}
                            <div role="status" aria-label="Loading places">
                                {#each ["60%", "45%", "70%"] as w (w)}
                                    <div class="row pref-row"><div class="t"><Skeleton {w} /></div></div>
                                {/each}
                            </div>
                        {/if}
                        {#each results as place (place.name + place.lat)}
                            <button type="button" class="row pref-row clickable" onclick={() => pickPlace(place)}>
                                <div class="min-w-0"><div class="t truncate">{place.name}</div></div>
                            </button>
                        {/each}
                        <button type="button" class="row pref-row clickable" onclick={toggleWeatherOnOff}>
                            <div>
                                <div class="t">
                                    {settings.weather === "off" ? "Turn weather on" : "Turn weather off"}
                                </div>
                            </div>
                        </button>
                    {:else}
                        <button type="button" class="row pref-row clickable" onclick={() => (searchingPlace = true)}>
                            <div class="min-w-0">
                                <div class="t">Weather location</div>
                                <div class="s truncate">
                                    {settings.weather === "off" ? "Off" : (settings.place?.name ?? "Windows location")}
                                </div>
                            </div>
                            <Icon name="chevron" size={16} />
                        </button>
                    {/if}
                {/snippet}
                {@render group(
                    "Location",
                    locationGroup,
                    searchingPlace
                        ? undefined
                        : "Used only for local weather and sunrise times. Nothing is shared or tracked.",
                )}
                {#snippet spotifyGroup()}
                    <div class="row pref-row">
                        <div class="min-w-0">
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
                    "Spotify",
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
                {@render group("Lyrics", lyricsGroup)}
            {:else}
                {#snippet aboutGroup()}
                    <div class="row pref-row">
                        <div><div class="t">Version</div></div>
                        <span class="version">{__WISP_VERSION__}</span>
                    </div>
                    <button type="button" class="row pref-row clickable" onclick={() => void quitApp()}>
                        <div><div class="t">Quit Wisp</div></div>
                        <Icon name="chevron" size={16} />
                    </button>
                {/snippet}
                {@render group("Wisp", aboutGroup)}
            {/if}
        </div>
    {/snippet}
</Shelf>

<style>
    .title {
        font: 550 22px/1 var(--font-display);
    }

    .prefs {
        margin-top: 14px;
        width: 100%;
    }

    .prefs.horizon {
        width: 560px;
    }

    .group + .group {
        margin-top: 14px;
    }

    .group-label {
        margin: 0 0 6px;
        padding: 0 14px;
        font-weight: 500;
    }

    .group-card {
        display: flex;
        flex-direction: column;
        padding: 4px;
        border-radius: 16px;
        corner-shape: superellipse(1.3);
        background: var(--item);
        box-shadow: inset 0 0 0 1px var(--glass-edge);
    }

    .group-note {
        margin: 7px 0 0;
        padding: 0 14px;
        font-size: 12px;
        line-height: 1.4;
        color: var(--ink-muted);
    }

    .pref-row {
        position: relative;
        width: 100%;
        padding: 9px 12px;
        border-radius: 12px;
        justify-content: space-between;
        text-align: left;
    }

    .prefs.vertical .pref-row {
        padding: 9px 10px;
        gap: 12px;
    }

    .group-card > .pref-row + .pref-row {
        margin-top: 1px;
    }

    .group-card > .pref-row + .pref-row::before {
        content: "";
        position: absolute;
        top: -1px;
        left: 12px;
        right: 12px;
        height: 1px;
        background: var(--glass-edge);
        pointer-events: none;
    }

    .group-card > .clickable:hover::before,
    .group-card > .clickable:hover + .pref-row::before {
        opacity: 0;
    }

    .clickable {
        cursor: pointer;
    }

    .clickable:hover {
        background: var(--row-hover);
    }

    .t {
        font-size: 15px;
        line-height: 1.25;
        color: var(--ink);
    }

    .s {
        font-size: 12.5px;
        color: var(--ink-muted);
        line-height: 1.3;
        margin-top: 2px;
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

    .calm-btn {
        display: inline-flex;
        align-items: center;
        gap: 6px;
        font-size: 13px;
        color: var(--ink-muted);
        white-space: nowrap;
        cursor: pointer;
        transition: color 160ms var(--ease-fold);
    }

    @media (hover: hover) {
        .calm-btn:hover {
            color: var(--ink);
        }
    }

    @media (prefers-reduced-motion: reduce) {
        .calm-btn {
            transition-duration: 1ms;
        }
    }

    :global(:root[data-calm="true"]) .calm-btn {
        transition-duration: 1ms;
    }

    .undo-btn {
        color: var(--accent);
        font-size: 13px;
        font-weight: 500;
        cursor: pointer;
    }

    .version {
        font-size: 13px;
        color: var(--ink-muted);
        font-variant-numeric: tabular-nums;
    }

    .search-row {
        display: flex;
        align-items: center;
        gap: 8px;
        margin-bottom: 4px;
    }
</style>
