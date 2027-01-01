import { finite, flag, isRecord, jsonRecord, oneOf, positive, text } from "./modules/parse.ts";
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
export type NotificationsMode = "ask" | "on" | "off";
export type TempUnitSetting = "auto" | "celsius" | "fahrenheit";
export const CURRENCIES = ["USD", "CAD", "EUR", "GBP", "JPY", "AUD", "CHF"] as const;
export type CurrencyCode = (typeof CURRENCIES)[number];
export const MODULES = ["clock", "weather", "music", "finance", "system", "notes"] as const;
export type ModuleId = (typeof MODULES)[number];
export type SettingsSection = "general" | "pages" | "wisp" | "appearance" | "privacy" | "about" | "dev";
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
    notifications: NotificationsMode;
    /** Off shows who sent it, not what it says. */
    noticeText: boolean;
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
    notifications: "ask",
    noticeText: true,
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

const degrees = (value: unknown, limit: number): number | undefined => {
    const n = finite(value);
    return n !== undefined && Math.abs(n) <= limit ? n : undefined;
};

function parsePlace(value: unknown): Place | null {
    if (!isRecord(value)) return null;
    const name = text(value.name).trim();
    const lat = degrees(value.lat, 90);
    const lon = degrees(value.lon, 180);
    return name && lat !== undefined && lon !== undefined ? { name, lat, lon } : null;
}

function parseSpeed(value: unknown): StoredSpeed | null {
    if (!isRecord(value)) return null;
    const [down, up, ping, jitter, at] = [value.down, value.up, value.ping, value.jitter, value.at].map((v) => {
        const n = finite(v);
        return n !== undefined && n >= 0 ? n : null;
    });
    if (down === null || up === null || ping === null || jitter === null || at === null) return null;
    return { down, up, ping, jitter, at, where: text(value.where, "Cloudflare") };
}

function parseModules(value: unknown): ModuleId[] {
    const known = Array.isArray(value) ? value.filter((id): id is ModuleId => MODULES.includes(id)) : [];
    return [...new Set(known)];
}

function parsePageOrder(value: unknown): ModuleId[] {
    const kept = parseModules(value);
    return [...kept, ...MODULES.filter((id) => !kept.includes(id))];
}

const isTint = (value: string): value is TintName => Object.hasOwn(TINTS, value);

function parseTint(value: unknown): TintName {
    const name = text(value);
    return isTint(name) ? name : DEFAULTS.tint;
}

function parseLook(r: Record<string, unknown>) {
    return {
        layout: oneOf(r.layout, ["horizon", "vertical"], DEFAULTS.layout),
        glass: oneOf(r.glass, ["mica", "solid"], DEFAULTS.glass),
        clockFace: oneOf(r.clockFace, ["digital", "analog"], DEFAULTS.clockFace),
        clockFormat: oneOf(r.clockFormat, ["auto", "12h", "24h"], DEFAULTS.clockFormat),
        calm: oneOf(r.calm, ["system", "on", "off"], DEFAULTS.calm),
        tempUnit: oneOf(r.tempUnit, ["auto", "celsius", "fahrenheit"], DEFAULTS.tempUnit),
        currency: oneOf(r.currency, CURRENCIES, DEFAULTS.currency),
        matchAccent: flag(r.matchAccent, DEFAULTS.matchAccent),
        face: parseFace(r.face),
        tint: parseTint(r.tint),
    };
}

function parseModuleSettings(r: Record<string, unknown>) {
    return {
        weather: oneOf(r.weather, ["ask", "on", "off"], DEFAULTS.weather),
        lyrics: oneOf(r.lyrics, ["ask", "on", "off"], DEFAULTS.lyrics),
        notifications: oneOf(r.notifications, ["ask", "on", "off"], DEFAULTS.notifications),
        noticeText: flag(r.noticeText, DEFAULTS.noticeText),
        place: parsePlace(r.place),
        timerPreset: Math.round(positive(r.timerPreset) ?? DEFAULTS.timerPreset),
        pageOrder: parsePageOrder(r.pageOrder),
        pagesOff: parseModules(r.pagesOff).filter((id) => id !== "clock" && id !== "weather"),
        lastSpeedTest: parseSpeed(r.lastSpeedTest),
        cpuTemperature: flag(r.cpuTemperature, DEFAULTS.cpuTemperature),
        notesShelf: flag(r.notesShelf, DEFAULTS.notesShelf),
    };
}

export function parse(raw: string | null): Settings {
    const r = jsonRecord(raw);
    if (!r) return { ...DEFAULTS };
    return {
        ...parseLook(r),
        ...parseModuleSettings(r),
        hideFullscreen: flag(r.hideFullscreen, DEFAULTS.hideFullscreen),
        follow: flag(r.follow, DEFAULTS.follow),
        expressions: flag(r.expressions, DEFAULTS.expressions),
        sleepWhenIdle: flag(r.sleepWhenIdle, flag(r.sleepAtNight, DEFAULTS.sleepWhenIdle)),
        live: flag(r.live, DEFAULTS.live),
        autoUpdate: flag(r.autoUpdate, DEFAULTS.autoUpdate),
    };
}
