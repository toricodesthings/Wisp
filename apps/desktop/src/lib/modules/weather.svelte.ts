import { untrack } from "svelte";
import { locate } from "../platform/window.ts";
import { settings } from "../settings.svelte.ts";
import {
    describe,
    forecastUrl,
    hours,
    isStale,
    nextChange,
    placeKey,
    sun,
    sunEvents,
    toUnit,
    unitFor,
    week,
    windSpeed,
    type TempUnit,
    type WeatherData,
} from "./weather.ts";

// A forecast cached under the old key lacks the wind, hourly temperature and week, so the new page would render half-empty.
const CACHE_KEY = "wisp.weather.v2";
const REFRESH_MS = 30 * 60_000;

type CachedWeather = { data: WeatherData; fetchedAt: number; key?: string };

function loadCache(): CachedWeather | null {
    try {
        if (typeof localStorage === "undefined") return null;
        const raw = localStorage.getItem(CACHE_KEY);
        if (!raw) return null;
        const parsed = JSON.parse(raw) as CachedWeather;
        if (parsed?.data?.current && typeof parsed.fetchedAt === "number") return parsed;
        return null;
    } catch {
        return null;
    }
}

const initial = loadCache();
let data = $state<WeatherData | null>(initial?.data ?? null);
let fetchedAt = $state<number>(initial?.fetchedAt ?? 0);
let dataKey = $state<string>(initial?.key ?? placeKey(settings.place));
let locationDenied = $state(false);
let loadingSince = $state<number | null>(null);
let lastLoadStart = 0;

async function fetchForecast(lat: number, lon: number, key: string) {
    try {
        const res = await fetch(forecastUrl(lat, lon));
        if (!res.ok) return;
        const json = (await res.json()) as WeatherData;
        if (!json?.current) return;
        data = json;
        dataKey = key;
        fetchedAt = Date.now();
        locationDenied = false;
        try {
            if (typeof localStorage !== "undefined") {
                localStorage.setItem(CACHE_KEY, JSON.stringify({ data: json, fetchedAt, key }));
            }
        } catch {
            // Storage may be unavailable.
        }
    } catch {
        // Keep last known forecast on network failure.
    }
}

async function resolveAndFetch(force = false) {
    if (settings.weather !== "on") return;
    if (!force && fetchedAt > 0 && Date.now() - fetchedAt < REFRESH_MS) return;

    const key = placeKey(settings.place);
    loadingSince = lastLoadStart = Date.now();
    try {
        if (settings.place) {
            locationDenied = false;
            await fetchForecast(settings.place.lat, settings.place.lon, key);
            return;
        }

        const coords = await locate();
        if (!coords) {
            locationDenied = true;
            return;
        }
        locationDenied = false;
        await fetchForecast(coords[0], coords[1], key);
    } finally {
        loadingSince = null;
    }
}

// Settings can change from reset and undo too, so refresh follows the store rather than one handler.
$effect.root(() => {
    $effect(() => {
        const mode = settings.weather;
        const place = settings.place;
        if (mode !== "on") return;
        untrack(() => void resolveAndFetch(dataKey !== placeKey(place)));
        const id = window.setInterval(() => void resolveAndFetch(false), REFRESH_MS);
        return () => clearInterval(id);
    });
});

export const weather = {
    get data() {
        return data;
    },
    get fetchedAt() {
        return fetchedAt;
    },
    get locationDenied() {
        return locationDenied;
    },
    get loading() {
        return loadingSince !== null;
    },
    get pending() {
        return (
            settings.weather === "on" &&
            loadingSince !== null &&
            (data === null || dataKey !== placeKey(settings.place))
        );
    },
    get loadingSince() {
        return loadingSince;
    },
    get lastLoadStart() {
        return lastLoadStart;
    },
    get hasLocation() {
        return settings.weather === "on" && data !== null;
    },
    isStale(nowMs = Date.now()) {
        return fetchedAt > 0 && isStale(fetchedAt, nowMs);
    },
    staleText(nowMs = Date.now()) {
        const hours = Math.max(1, Math.round((nowMs - fetchedAt) / 3600_000));
        return `Updated ${hours} h ago`;
    },
    get unit(): TempUnit {
        if (settings.tempUnit !== "auto") return settings.tempUnit;
        return unitFor(typeof navigator !== "undefined" ? navigator.language : "en-US");
    },
    temp(celsius: number) {
        return Math.round(toUnit(celsius, this.unit));
    },
    describe(now: Date) {
        if (!data) return null;
        const max = data.daily?.temperature_2m_max?.[0];
        return describe(
            data.current,
            data.hourly,
            max === undefined ? max : toUnit(max, this.unit),
            now,
            undefined,
            settings.clockFormat,
        );
    },
    sun(now: Date) {
        if (!data?.daily) return null;
        return sun(data.daily, now, undefined, settings.clockFormat);
    },
    get wind() {
        if (!data) return null;
        const kmh = data.current.wind_speed_10m;
        return { kmh, from: data.current.wind_direction_10m, ...windSpeed(kmh, this.unit) };
    },
    get feels() {
        return data ? this.temp(data.current.apparent_temperature) : null;
    },
    get week() {
        return data ? week(data) : [];
    },
    get sunEvents() {
        return data ? sunEvents(data.daily, undefined, settings.clockFormat) : [];
    },
    hours(now: Date, offset = 0) {
        return data ? hours(data, now, offset) : [];
    },
    next(now: Date) {
        return data ? nextChange(data, now) : null;
    },
    refresh() {
        void resolveAndFetch(true);
    },
    refreshIfNeeded() {
        void resolveAndFetch(false);
    },
    async enable() {
        settings.weather = "on";
        await resolveAndFetch(true);
    },
    dismissOffer() {
        settings.weather = "off";
        locationDenied = false;
    },
};
