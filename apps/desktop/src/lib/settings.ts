import { parseFace, type Face } from "./mascot/face.ts";
import { TINTS, type TintName } from "./mascot/rig.ts";
import type { StoredSpeed } from "./modules/system.ts";
import type { ClockFormat } from "./time.ts";

export type { ClockFormat };
export type Layout = "horizon" | "vertical";
export type ClockFace = "digital" | "analog";
export type GlassMode = "mica" | "solid";
export type Calm = "system" | "on" | "off";
export type WeatherMode = "ask" | "on" | "off";
export type LyricsMode = "ask" | "on" | "off";
export type TempUnitSetting = "auto" | "celsius" | "fahrenheit";
export const CURRENCIES = ["USD", "CAD", "EUR", "GBP", "JPY", "AUD", "CHF"] as const;
export type CurrencyCode = (typeof CURRENCIES)[number];
export const MODULES = ["clock", "weather", "music", "finance", "system", "notes"] as const;
export type ModuleId = (typeof MODULES)[number];
export type SettingsSection = "general" | "wisp" | "appearance" | "privacy" | "about" | "dev";
export type PreviewKind = "follow" | "expressions" | "sleep" | "calm" | "tint";
export type Place = { name: string; lat: number; lon: number };

export type Settings = {
    layout: Layout;
    glass: GlassMode;
    clockFace: ClockFace;
    clockFormat: ClockFormat;
    hideFullscreen: boolean;
    follow: boolean;
    expressions: boolean;
    sleepWhenIdle: boolean;
    calm: Calm;
    weather: WeatherMode;
    lyrics: LyricsMode;
    place: Place | null;
    timerPreset: number;
    live: boolean;
    tempUnit: TempUnitSetting;
    currency: CurrencyCode;
    tint: TintName;
    face: Face;
    matchAccent: boolean;
    pageOrder: ModuleId[];
    pagesOff: ModuleId[];
    lastSpeedTest: StoredSpeed | null;
    cpuTemperature: boolean;
    notesShelf: boolean;
    autoUpdate: boolean;
};

export const SETTINGS_KEY = "wisp.settings";

export const DEFAULTS: Settings = {
    layout: "horizon",
    glass: "mica",
    clockFace: "digital",
    clockFormat: "auto",
    hideFullscreen: true,
    follow: true,
    expressions: true,
    sleepWhenIdle: true,
    calm: "system",
    weather: "ask",
    lyrics: "ask",
    place: null,
    timerPreset: 25,
    live: true,
    tempUnit: "auto",
    currency: "USD",
    tint: "frost",
    face: {},
    matchAccent: true,
    pageOrder: [...MODULES],
    pagesOff: [],
    lastSpeedTest: null,
    cpuTemperature: true,
    notesShelf: true,
    autoUpdate: false,
};

function parsePlace(value: unknown): Place | null {
    if (!value || typeof value !== "object") return null;
    const { name, lat, lon } = value as Record<string, unknown>;
    if (typeof name !== "string" || !name.trim()) return null;
    if (typeof lat !== "number" || !Number.isFinite(lat) || lat < -90 || lat > 90) return null;
    if (typeof lon !== "number" || !Number.isFinite(lon) || lon < -180 || lon > 180) return null;
    return { name: name.trim(), lat, lon };
}

function parseSpeed(value: unknown): StoredSpeed | null {
    if (!value || typeof value !== "object") return null;
    const r = value as Record<string, unknown>;
    const n = (k: string) => (typeof r[k] === "number" && Number.isFinite(r[k]) && r[k] >= 0 ? r[k] : null);
    const [down, up, ping, jitter, at] = ["down", "up", "ping", "jitter", "at"].map(n);
    if (down === null || up === null || ping === null || jitter === null || at === null) return null;
    return { down, up, ping, jitter, at, where: typeof r.where === "string" ? r.where : "Cloudflare" };
}

function parseModules(value: unknown): ModuleId[] {
    const known = Array.isArray(value) ? value.filter((id): id is ModuleId => MODULES.includes(id)) : [];
    return [...new Set(known)];
}

export function parse(raw: string | null): Settings {
    if (!raw) return { ...DEFAULTS };
    let data: unknown;
    try {
        data = JSON.parse(raw);
    } catch {
        return { ...DEFAULTS };
    }
    if (!data || typeof data !== "object") return { ...DEFAULTS };
    const r = data as Record<string, unknown>;
    return {
        layout: r.layout === "horizon" || r.layout === "vertical" ? r.layout : DEFAULTS.layout,
        glass: r.glass === "mica" || r.glass === "solid" ? r.glass : DEFAULTS.glass,
        clockFace: r.clockFace === "digital" || r.clockFace === "analog" ? r.clockFace : DEFAULTS.clockFace,
        clockFormat:
            r.clockFormat === "auto" || r.clockFormat === "12h" || r.clockFormat === "24h"
                ? r.clockFormat
                : DEFAULTS.clockFormat,
        hideFullscreen: typeof r.hideFullscreen === "boolean" ? r.hideFullscreen : DEFAULTS.hideFullscreen,
        follow: typeof r.follow === "boolean" ? r.follow : DEFAULTS.follow,
        expressions: typeof r.expressions === "boolean" ? r.expressions : DEFAULTS.expressions,
        sleepWhenIdle:
            typeof r.sleepWhenIdle === "boolean"
                ? r.sleepWhenIdle
                : typeof r.sleepAtNight === "boolean"
                  ? r.sleepAtNight
                  : DEFAULTS.sleepWhenIdle,
        calm: r.calm === "system" || r.calm === "on" || r.calm === "off" ? r.calm : DEFAULTS.calm,
        weather: r.weather === "ask" || r.weather === "on" || r.weather === "off" ? r.weather : DEFAULTS.weather,
        lyrics: r.lyrics === "ask" || r.lyrics === "on" || r.lyrics === "off" ? r.lyrics : DEFAULTS.lyrics,
        place: parsePlace(r.place),
        timerPreset:
            typeof r.timerPreset === "number" && Number.isFinite(r.timerPreset) && r.timerPreset > 0
                ? Math.round(r.timerPreset)
                : DEFAULTS.timerPreset,
        live: typeof r.live === "boolean" ? r.live : DEFAULTS.live,
        tempUnit:
            r.tempUnit === "auto" || r.tempUnit === "celsius" || r.tempUnit === "fahrenheit"
                ? r.tempUnit
                : DEFAULTS.tempUnit,
        currency:
            typeof r.currency === "string" && (CURRENCIES as readonly string[]).includes(r.currency)
                ? (r.currency as CurrencyCode)
                : DEFAULTS.currency,
        matchAccent: typeof r.matchAccent === "boolean" ? r.matchAccent : DEFAULTS.matchAccent,
        pageOrder: (() => {
            const kept = parseModules(r.pageOrder);
            return [...kept, ...MODULES.filter((id) => !kept.includes(id))];
        })(),
        pagesOff: parseModules(r.pagesOff).filter((id) => id !== "clock" && id !== "weather"),
        lastSpeedTest: parseSpeed(r.lastSpeedTest),
        cpuTemperature: typeof r.cpuTemperature === "boolean" ? r.cpuTemperature : DEFAULTS.cpuTemperature,
        notesShelf: typeof r.notesShelf === "boolean" ? r.notesShelf : DEFAULTS.notesShelf,
        autoUpdate: typeof r.autoUpdate === "boolean" ? r.autoUpdate : DEFAULTS.autoUpdate,
        face: parseFace(r.face),
        tint: typeof r.tint === "string" && Object.hasOwn(TINTS, r.tint) ? (r.tint as TintName) : DEFAULTS.tint,
    };
}
