<script lang="ts">
    import { untrack } from "svelte";
    import { MediaQuery } from "svelte/reactivity";
    import Shelf from "../island/Shelf.svelte";
    import { TINTS } from "../mascot/rig.ts";
    import TintPicker from "../mascot/TintPicker.svelte";
    import type { TempUnit } from "../modules/weather.ts";
    import { weather } from "../modules/weather.svelte.ts";
    import { autostart, holdFocus, quitApp } from "../platform/window.ts";
    import type { Calm, Layout, Place } from "../settings.ts";
    import { reset as resetSettings, settings } from "../settings.svelte.ts";
    import Icon from "../ui/Icon.svelte";
    import Menu from "../ui/Menu.svelte";
    import Button from "../ui/primitives/Button.svelte";
    import Segmented from "../ui/primitives/Segmented.svelte";

    export type SettingsSection = "general" | "wisp" | "appearance" | "about";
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
    const light = new MediaQuery("(prefers-color-scheme: light)");
    const SECTIONS: { id: SettingsSection; label: string }[] = [
        { id: "general", label: "General" },
        { id: "wisp", label: "Wisp" },
        { id: "appearance", label: "Appearance" },
        { id: "about", label: "About" },
    ];

    const UNITS: { id: TempUnit; label: string }[] = [
        { id: "celsius", label: "°C" },
        { id: "fahrenheit", label: "°F" },
    ];
    const LAYOUTS: { id: Layout; label: string }[] = [
        { id: "horizon", label: "Horizon" },
        { id: "vertical", label: "Vertical" },
    ];

    let startWithWindows = $state(false);
    let undoReset = $state<(() => void) | null>(null);
    let undoTimer = 0;
    let calmMenuOpen = $state(false);
    let searchingPlace = $state(untrack(() => initialSearch));
    let query = $state("");
    let results = $state<Place[]>([]);

    void autostart().then((v) => (startWithWindows = v));

    // Focus and search belong to the field, so they live on it: they start when it mounts and stop when it goes.
    function focusOnMount(el: HTMLInputElement) {
        holdFocus(true);
        el.focus();
    }

    function searchPlaces() {
        const q = query.trim();
        if (q.length < 2) {
            results = [];
            return;
        }
        const ctrl = new AbortController();
        const id = window.setTimeout(async () => {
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
            }
        }, 250);
        return () => {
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

    const CALM_LABELS: Record<Calm, string> = {
        system: "Match Windows",
        on: "On",
        off: "Off",
    };
</script>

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
                onchange={(id) => {
                    searchingPlace = false;
                    onsection(id);
                }}
            />
        </div>

        <div class={["prefs", layout]}>
            {#if section === "general"}
                {#if searchingPlace}
                    <div class="row search-row">
                        <input
                            type="text"
                            bind:value={query}
                            placeholder="Search city or region"
                            class="search-input"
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
                    {#each results as place (place.name + place.lat)}
                        <button type="button" class="row pref-row clickable" onclick={() => pickPlace(place)}>
                            <div class="min-w-0"><div class="t truncate">{place.name}</div></div>
                        </button>
                    {/each}
                    <button type="button" class="row pref-row clickable" onclick={toggleWeatherOnOff}>
                        <div>
                            <div class="t">{settings.weather === "off" ? "Turn weather on" : "Turn weather off"}</div>
                        </div>
                    </button>
                {:else}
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

                    <button type="button" class="row pref-row clickable" onclick={() => (searchingPlace = true)}>
                        <div class="min-w-0">
                            <div class="t">Weather location</div>
                            <div class="s truncate">
                                {settings.weather === "off" ? "Off" : (settings.place?.name ?? "Windows location")}
                            </div>
                        </div>
                        <Icon name="chevron" size={16} />
                    </button>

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
                {/if}
            {:else if section === "wisp"}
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
            {:else if section === "appearance"}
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
            {:else}
                <div class="row pref-row">
                    <div><div class="t">Version</div></div>
                    <span class="version">{__WISP_VERSION__}</span>
                </div>
                <button type="button" class="row pref-row clickable" onclick={() => void quitApp()}>
                    <div><div class="t">Quit Wisp</div></div>
                    <Icon name="chevron" size={16} />
                </button>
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

    .pref-row {
        width: 100%;
        padding: 10px 14px;
        justify-content: space-between;
        text-align: left;
    }

    .prefs.vertical .pref-row {
        padding: 10px 12px;
        gap: 16px;
    }

    .pref-row + .pref-row {
        margin-top: 2px;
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
    }

    .calm-btn:hover {
        color: var(--ink);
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
        padding: 6px 10px;
        background: var(--item);
        margin-bottom: 6px;
    }

    .search-input {
        flex: 1;
        min-width: 0;
        background: transparent;
        border: 0;
        color: var(--ink);
        font: 400 14px/1.3 var(--font-sans);
    }

    .search-input::placeholder {
        color: var(--ink-muted);
    }
</style>
