import { duration, formatter, hourCycle, parts, type ClockFormat } from "../time.ts";
import type { GlyphName } from "../ui/glyphs.ts";
import type { IconName } from "../ui/icons.ts";

export type TempUnit = "celsius" | "fahrenheit";

export type WeatherCurrent = {
    temperature_2m: number;
    apparent_temperature: number;
    weather_code: number;
    wind_speed_10m: number;
    wind_direction_10m: number;
};

export type WeatherHourly = {
    time: string[];
    temperature_2m: number[];
    weather_code: number[];
    precipitation_probability: number[];
};

export type WeatherDaily = {
    sunrise: string[];
    sunset: string[];
    daylight_duration: number[];
    weather_code: number[];
    temperature_2m_max: number[];
    temperature_2m_min: number[];
    precipitation_probability_max: number[];
};

export type WeatherData = {
    current: WeatherCurrent;
    hourly: WeatherHourly;
    daily: WeatherDaily;
};

const FAHRENHEIT_REGIONS = new Set(["US", "LR", "MM", "BS", "KY", "PW", "FM", "MH"]);

export function unitFor(language: string): TempUnit {
    const region = language.split(/[-_]/)[1]?.toUpperCase();
    return region && FAHRENHEIT_REGIONS.has(region) ? "fahrenheit" : "celsius";
}

export function toUnit(celsius: number, unit: TempUnit): number {
    return unit === "fahrenheit" ? (celsius * 9) / 5 + 32 : celsius;
}

export function windSpeed(kmh: number, unit: TempUnit): { speed: number; unit: "mph" | "km/h" } {
    return unit === "fahrenheit" ? { speed: kmh * 0.621371, unit: "mph" } : { speed: kmh, unit: "km/h" };
}

export function forecastUrl(lat: number, lon: number): string {
    const rLat = Math.round(lat * 100) / 100;
    const rLon = Math.round(lon * 100) / 100;
    const params = new URLSearchParams({
        latitude: String(rLat),
        longitude: String(rLon),
        current: "temperature_2m,apparent_temperature,weather_code,wind_speed_10m,wind_direction_10m",
        hourly: "temperature_2m,weather_code,precipitation_probability",
        daily: "weather_code,sunrise,sunset,daylight_duration,temperature_2m_max,temperature_2m_min,precipitation_probability_max",
        timezone: "auto",
        forecast_days: "7",
    });
    return `https://api.open-meteo.com/v1/forecast?${params}`;
}

export function isStale(fetchedAt: number, nowMs: number): boolean {
    return nowMs - fetchedAt >= 90 * 60_000;
}

export type Phase = "rain" | "snow";
export type Glyph = "sun" | "partly" | "cloud" | "rain" | "snow";
export type Sky = {
    kind: "rain" | "freezing" | "snow" | "fog";
    strength: "light" | "moderate" | "heavy";
} | null;

type WmoInfo = { label: string; glyph: Glyph; phase: Phase | null; sky: Sky; warmth: number };

const info = (label: string, glyph: Glyph, warmth: number, phase: Phase | null = null, sky: Sky = null): WmoInfo => ({
    label,
    glyph,
    phase,
    sky,
    warmth,
});
const rain = (strength: "light" | "moderate" | "heavy") => ({ kind: "rain", strength }) as const;
const freezing = (strength: "light" | "moderate" | "heavy") => ({ kind: "freezing", strength }) as const;
const snow = (strength: "light" | "moderate" | "heavy") => ({ kind: "snow", strength }) as const;

const WMO: readonly [number[], WmoInfo][] = [
    [[0], info("Clear", "sun", 85)],
    [[1, 2], info("Mostly clear", "partly", 70)],
    [[3], info("Cloudy", "cloud", 35)],
    [[45, 48], info("Fog", "cloud", 25, null, { kind: "fog", strength: "moderate" })],
    [[51, 53, 55], info("Drizzle", "rain", 20, "rain", rain("light"))],
    [[56], info("Freezing drizzle", "rain", 20, "rain", freezing("light"))],
    [[57], info("Freezing drizzle", "rain", 20, "rain", freezing("moderate"))],
    [[61, 80], info("Light rain", "rain", 20, "rain", rain("light"))],
    [[63, 81], info("Rain", "rain", 15, "rain", rain("moderate"))],
    [[65, 82], info("Heavy rain", "rain", 10, "rain", rain("heavy"))],
    [[66], info("Freezing rain", "rain", 10, "rain", freezing("light"))],
    [[67], info("Freezing rain", "rain", 10, "rain", freezing("heavy"))],
    [[71, 77, 85], info("Light snow", "snow", 5, "snow", snow("light"))],
    [[73], info("Snow", "snow", 5, "snow", snow("moderate"))],
    [[75, 86], info("Heavy snow", "snow", 5, "snow", snow("heavy"))],
];
const BY_CODE = new Map(WMO.flatMap(([codes, entry]) => codes.map((code) => [code, entry] as const)));

export function wmo(code: number): WmoInfo {
    const known = BY_CODE.get(code);
    if (known) return known;
    if (code >= 95) return info("Thunderstorm", "rain", 10, "rain", rain("heavy"));
    return info("Cloudy", "cloud", 35);
}

export function precipWord(code: number): string {
    if (wmo(code).phase === "snow") return "snow";
    if (code === 56 || code === 57) return "freezing drizzle";
    if (code === 66 || code === 67) return "freezing rain";
    if (code >= 51 && code <= 55) return "drizzle";
    return "rain";
}

const COMPASS = ["north", "north-east", "east", "south-east", "south", "south-west", "west", "north-west"];

export function compass(deg: number): string {
    return COMPASS[Math.round((((deg % 360) + 360) % 360) / 45) % 8];
}

export function lean(kmh: number, deg: number): number {
    return Math.min(16, 0.6 * kmh) * Math.sin((deg * Math.PI) / 180);
}

export function hourLabel(iso: string, locale?: string, format?: ClockFormat): string {
    const d = new Date(iso);
    const f = formatter(locale, { hour: "numeric", hourCycle: hourCycle(format) }).formatToParts(d);
    const h = f.find((p) => p.type === "hour")?.value ?? "";
    const dp =
        f
            .find((p) => p.type === "dayPeriod")
            ?.value?.trim()
            .toLowerCase() ?? "";
    return dp ? `${h} ${dp}` : `${h}:00`;
}

function findHour(
    hourly: Pick<WeatherHourly, "time" | "weather_code" | "precipitation_probability">,
    nowMs: number,
    limitMs: number,
    match: (code: number, prob: number) => boolean,
): { time: string; code: number } | null {
    for (let i = 0; i < hourly.time.length; i++) {
        const t = new Date(hourly.time[i]).getTime();
        if (t <= nowMs || t > limitMs) continue;
        const code = hourly.weather_code[i] ?? 0;
        const prob = hourly.precipitation_probability[i] ?? 0;
        if (match(code, prob)) return { time: hourly.time[i], code };
    }
    return null;
}

type Change = { kind: "clears"; phase: Phase; time: string } | { kind: "from"; phase: Phase; time: string };

function change(
    code: number,
    hourly: Pick<WeatherHourly, "time" | "weather_code" | "precipitation_probability">,
    nowMs: number,
): Change | null {
    const limitMs = nowMs + 12 * 3600_000;
    const phase = wmo(code).phase;
    if (phase) {
        const clear = findHour(hourly, nowMs, limitMs, (c, prob) => c < 51 && prob < 60);
        return clear && { kind: "clears", phase, time: clear.time };
    }
    const wet = findHour(hourly, nowMs, limitMs, (c, prob) => c >= 51 || prob >= 60);
    return wet && { kind: "from", phase: wmo(wet.code).phase ?? "rain", time: wet.time };
}

export type WeatherSummary = { icon: IconName; label: string; detail: string; warmth: number };

export function describe(
    current: Pick<WeatherCurrent, "weather_code">,
    hourly: Pick<WeatherHourly, "time" | "weather_code" | "precipitation_probability">,
    dailyMax: number | undefined,
    now: Date,
    locale?: string,
    format?: ClockFormat,
): WeatherSummary {
    const w = wmo(current.weather_code);
    const base = { icon: w.glyph, label: w.label, warmth: w.warmth };
    const c = change(current.weather_code, hourly, now.getTime());

    if (c?.kind === "clears") return { ...base, detail: `Clears by ${hourLabel(c.time, locale, format)}` };
    if (c)
        return { ...base, detail: `${c.phase === "snow" ? "Snow" : "Rain"} from ${hourLabel(c.time, locale, format)}` };

    if (dailyMax !== undefined && Number.isFinite(dailyMax)) {
        return { ...base, detail: `High ${Math.round(dailyMax)}°` };
    }
    return { ...base, detail: "" };
}

export type Hour = {
    time: string;
    temp: number;
    code: number;
    precip: number;
    phase: Phase | null;
    night: boolean;
    sunrise: boolean;
};

const HOUR_MS = 3600_000;
const dayOf = (iso: string) => iso.slice(0, 10);

export function hours(data: WeatherData, now: Date, dayOffset = 0): Hour[] {
    const { hourly, daily } = data;
    const nowMs = now.getTime();
    let current = 0;
    for (let i = 0; i < hourly.time.length; i++) {
        if (new Date(hourly.time[i]).getTime() <= nowMs) current = i;
    }
    const midnight = dayOffset > 0 ? hourly.time.findIndex((t) => dayOf(t) === dayOf(daily.sunrise[dayOffset])) : -1;
    const start = Math.max(0, Math.min(midnight >= 0 ? midnight : current, hourly.time.length - 24));
    return hourly.time.slice(start, start + 24).map((time, k) => {
        const i = start + k;
        const t = new Date(time).getTime();
        const d = daily.sunrise.findIndex((r) => dayOf(r) === dayOf(time));
        const rise = d < 0 ? NaN : new Date(daily.sunrise[d]).getTime();
        const set = d < 0 ? NaN : new Date(daily.sunset[d]).getTime();
        const code = hourly.weather_code[i] ?? 0;
        return {
            time,
            temp: hourly.temperature_2m[i],
            code,
            precip: hourly.precipitation_probability[i] ?? 0,
            phase: wmo(code).phase,
            night: t < rise || t >= set,
            sunrise: Math.abs(t - rise) <= HOUR_MS / 2,
        };
    });
}

/** The current conditions as one glyph; after dark no sun shows. */
export function skyGlyph({ current, daily }: WeatherData, now: Date): GlyphName {
    const { glyph } = wmo(current.weather_code);
    const d = daily.sunrise.findIndex((r) => new Date(r).toDateString() === now.toDateString());
    const dark = d >= 0 && (now < new Date(daily.sunrise[d]) || now >= new Date(daily.sunset[d]));
    if (!dark) return glyph;
    return glyph === "sun" ? "moon" : glyph === "partly" ? "cloud" : glyph;
}

export type Day = { date: string; code: number; high: number; low: number; precip: number; phase: Phase | null };

export function week(data: WeatherData): Day[] {
    const { daily } = data;
    return daily.temperature_2m_max.slice(0, 7).map((high, i) => ({
        date: daily.sunrise[i],
        code: daily.weather_code[i],
        high,
        low: daily.temperature_2m_min[i],
        precip: daily.precipitation_probability_max[i] ?? 0,
        phase: wmo(daily.weather_code[i]).phase,
    }));
}

export type SunEvent = { kind: "sunrise" | "sunset"; at: number; label: string };

export function sunEvents(
    daily: Pick<WeatherDaily, "sunrise" | "sunset">,
    locale?: string,
    format?: ClockFormat,
): SunEvent[] {
    const at = (kind: SunEvent["kind"], iso: string): SunEvent => {
        const p = parts(new Date(iso), locale, format);
        return { kind, at: new Date(iso).getTime(), label: `${p.main} ${p.suffix}`.trim() };
    };
    return [...daily.sunrise.map((t) => at("sunrise", t)), ...daily.sunset.map((t) => at("sunset", t))].sort(
        (a, b) => a.at - b.at,
    );
}

export type NextChange = Change | { kind: "sunset"; phase: null; time: string; rising: boolean };

export function nextChange(data: WeatherData, now: Date): NextChange {
    const c = change(data.current.weather_code, data.hourly, now.getTime());
    if (c) return c;
    const sun = sunEvents(data.daily).find((e) => e.at > now.getTime());
    const iso = sun ? new Date(sun.at) : now;
    return { kind: "sunset", phase: null, time: iso.toISOString(), rising: sun?.kind === "sunrise" };
}

export function summary(
    list: Hour[],
    fmt: (celsius: number) => number = Math.round,
    locale?: string,
    format?: ClockFormat,
    day?: string,
): string {
    if (list.length === 0) return "";
    const bits: string[] = [
        day ? `${fmt(list[0].temp)}° at ${hourLabel(list[0].time, locale, format)}` : `${fmt(list[0].temp)}° now`,
    ];
    const low = list.reduce((a, h) => (h.temp < a.temp ? h : a));
    bits.push(`low ${fmt(low.temp)}° at ${hourLabel(low.time, locale, format)}`);
    const first = list.findIndex((h) => h.precip >= 30);
    if (first >= 0) {
        const peak = list.reduce((a, h) => (h.precip > a.precip ? h : a));
        bits.push(
            `${precipWord(peak.code)} ${peak.precip}% ${first === 0 && !day ? "now" : `from ${hourLabel(list[first].time, locale, format)}`}`,
        );
        const end = list.findIndex((h, i) => i > first && h.precip < 30);
        if (end >= 0) bits.push(`clearing by ${hourLabel(list[end].time, locale, format)}`);
    }
    return `${day ?? "Next 24 hours"}: ${bits.join(", ")}`;
}

export function sun(
    daily: Pick<WeatherDaily, "sunrise" | "sunset" | "daylight_duration">,
    now: Date,
    locale?: string,
    format?: ClockFormat,
): {
    sunrise: { main: string; suffix: string; line: string };
    sunset: { main: string; suffix: string; line: string };
} | null {
    const riseIso = daily.sunrise?.[0];
    const setIso = daily.sunset?.[0];
    const daylightSec = daily.daylight_duration?.[0];
    if (!riseIso || !setIso || daylightSec === undefined) return null;

    const riseDate = new Date(riseIso);
    const setDate = new Date(setIso);
    const riseParts = parts(riseDate, locale, format);
    const setParts = parts(setDate, locale, format);
    const diff = setDate.getTime() - now.getTime();
    const sunsetLine = diff >= 0 ? `Sunset · in ${duration(diff)}` : `Sunset · ${duration(-diff)} ago`;

    return {
        sunrise: {
            main: riseParts.main,
            suffix: riseParts.suffix,
            line: `${duration(daylightSec * 1000)} of daylight`,
        },
        sunset: {
            main: setParts.main,
            suffix: setParts.suffix,
            line: sunsetLine,
        },
    };
}

export const placeKey = (p: { lat: number; lon: number } | null) =>
    p ? `${p.lat.toFixed(2)},${p.lon.toFixed(2)}` : "auto";
