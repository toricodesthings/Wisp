<script lang="ts">
    import { MediaQuery } from "svelte/reactivity";
    import Shelf from "../island/Shelf.svelte";
    import { TINTS } from "../mascot/rig.ts";
    import TintPicker from "../mascot/TintPicker.svelte";
    import { weather } from "../modules/weather.svelte.ts";
    import { appVersion, autostart, holdFocus, quitApp } from "../platform/window.ts";
    import type { Calm, Layout, Place } from "../settings.ts";
    import { reset as resetSettings, settings } from "../settings.svelte.ts";
    import Icon from "../ui/Icon.svelte";
    import Menu from "../ui/Menu.svelte";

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

    let startWithWindows = $state(false);
    let version = $state("0.3.0");
    let undoReset = $state<(() => void) | null>(null);
    let undoTimer = 0;
    let calmMenuOpen = $state(false);
    let searchingPlace = $state(false);
    let query = $state("");
    let results = $state<Place[]>([]);
    let searchInput = $state<HTMLInputElement>();

    $effect(() => {
        if (initialSearch) {
            onsection("general");
            searchingPlace = true;
        }
    });

    $effect(() => {
        void autostart().then((v) => (startWithWindows = v));
        void appVersion().then((v) => (version = v));
    });

    $effect(() => {
        if (searchingPlace && searchInput) {
            holdFocus(true);
            searchInput.focus();
        }
    });

    $effect(() => {
        if (!searchingPlace) return;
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
    });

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

    function onSegKey(e: KeyboardEvent) {
        const idx = SECTIONS.findIndex((s) => s.id === section);
        if (e.key === "ArrowRight") {
            e.preventDefault();
            onsection(SECTIONS[(idx + 1) % SECTIONS.length].id);
        } else if (e.key === "ArrowLeft") {
            e.preventDefault();
            onsection(SECTIONS[(idx - 1 + SECTIONS.length) % SECTIONS.length].id);
        }
    }

    function onUnitKey(e: KeyboardEvent) {
        if (e.key === "ArrowRight" || e.key === "ArrowLeft") {
            e.preventDefault();
            settings.tempUnit = weather.unit === "celsius" ? "fahrenheit" : "celsius";
        }
    }

    function onLayoutKey(e: KeyboardEvent) {
        if (e.key === "ArrowRight" || e.key === "ArrowLeft") {
            e.preventDefault();
            settings.layout = settings.layout === "horizon" ? "vertical" : "horizon";
        }
    }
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
        <button type="button" class="pill control done" onclick={ondone}>Done</button>
    {/snippet}

    {#snippet body()}
        <div class="seg section-seg" role="tablist" aria-label="Settings sections" tabindex="-1" onkeydown={onSegKey}>
            {#each SECTIONS as s (s.id)}
                <button
                    type="button"
                    role="tab"
                    aria-selected={section === s.id}
                    onclick={() => {
                        searchingPlace = false;
                        onsection(s.id);
                    }}
                >
                    {s.label}
                </button>
            {/each}
        </div>

        <div class={["prefs", layout]}>
            {#if section === "general"}
                {#if searchingPlace}
                    <div class="row search-row">
                        <input
                            bind:this={searchInput}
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
                        />
                        <button type="button" class="pill control chip" onclick={() => (searchingPlace = false)}>
                            Back
                        </button>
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
                            <div
                                class="seg"
                                role="tablist"
                                aria-label="Temperature unit"
                                tabindex="-1"
                                onkeydown={onUnitKey}
                            >
                                {#each ["celsius", "fahrenheit"] as const as opt (opt)}
                                    <button
                                        type="button"
                                        role="tab"
                                        aria-selected={weather.unit === opt}
                                        onclick={() => (settings.tempUnit = opt)}
                                    >
                                        {opt === "celsius" ? "°C" : "°F"}
                                    </button>
                                {/each}
                            </div>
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
                    layout === "horizon" ? "Reacts to music, timers and the time of day" : "Music, timers, time of day",
                    settings.expressions,
                    () => {
                        settings.expressions = !settings.expressions;
                        onpreview("expressions");
                    },
                )}

                {@render toggleRow(
                    "Sleep at night",
                    layout === "horizon" ? "Drowsy from 11 pm, wakes when you return" : "Drowsy from 11 pm",
                    settings.sleepAtNight,
                    () => {
                        settings.sleepAtNight = !settings.sleepAtNight;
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
                    <div class="seg" role="tablist" aria-label="Layout" tabindex="-1" onkeydown={onLayoutKey}>
                        {#each ["horizon", "vertical"] as opt (opt)}
                            <button
                                type="button"
                                role="tab"
                                aria-selected={settings.layout === opt}
                                onclick={() => (settings.layout = opt as Layout)}
                            >
                                {opt === "horizon" ? "Horizon" : "Vertical"}
                            </button>
                        {/each}
                    </div>
                </div>
            {:else}
                <div class="row pref-row">
                    <div><div class="t">Version</div></div>
                    <span class="version">{version}</span>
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

    .done {
        height: 30px;
        padding: 0 14px;
        cursor: pointer;
    }

    .section-seg {
        margin-top: 10px;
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

    .chip {
        height: 26px;
        padding: 0 10px;
        font-size: 12px;
        cursor: pointer;
    }
</style>
