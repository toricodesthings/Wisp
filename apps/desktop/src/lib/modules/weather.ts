import { duration, parts } from "../time.ts";
import type { IconName } from "../ui/icons.ts";

export type TempUnit = "celsius" | "fahrenheit";

export type WeatherCurrent = {
    temperature_2m: number;
    weather_code: number;
};

export type WeatherHourly = {
    time: string[];
    weather_code: number[];
    precipitation_probability: number[];
};

export type WeatherDaily = {
    sunrise: string[];
    sunset: string[];
    daylight_duration: number[];
    temperature_2m_max: number[];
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

export function forecastUrl(lat: number, lon: number): string {
    const rLat = Math.round(lat * 100) / 100;
    const rLon = Math.round(lon * 100) / 100;
    const params = new URLSearchParams({
        latitude: String(rLat),
        longitude: String(rLon),
        current: "temperature_2m,weather_code",
        hourly: "weather_code,precipitation_probability",
        daily: "sunrise,sunset,daylight_duration,temperature_2m_max",
        timezone: "auto",
        forecast_days: "2",
    });
    return `https://api.open-meteo.com/v1/forecast?${params}`;
}

export function isStale(fetchedAt: number, nowMs: number): boolean {
    return nowMs - fetchedAt >= 90 * 60_000;
}

type WmoInfo = { label: string; icon: IconName; precip: boolean; snow: boolean; warmth: number };

function wmo(code: number): WmoInfo {
    if (code === 0) return { label: "Clear", icon: "sun", precip: false, snow: false, warmth: 85 };
    if (code === 1 || code === 2) return { label: "Mostly clear", icon: "sun", precip: false, snow: false, warmth: 70 };
    if (code === 3) return { label: "Cloudy", icon: "cloud", precip: false, snow: false, warmth: 35 };
    if (code === 45 || code === 48) return { label: "Fog", icon: "cloud", precip: false, snow: false, warmth: 25 };
    if (code >= 51 && code <= 57) return { label: "Drizzle", icon: "rain", precip: true, snow: false, warmth: 20 };
    if (code === 61 || code === 80) return { label: "Light rain", icon: "rain", precip: true, snow: false, warmth: 20 };
    if (code === 63 || code === 81) return { label: "Rain", icon: "rain", precip: true, snow: false, warmth: 15 };
    if (code === 65 || code === 66 || code === 67 || code === 82) {
        return { label: "Heavy rain", icon: "rain", precip: true, snow: false, warmth: 10 };
    }
    if ((code >= 71 && code <= 77) || code === 85 || code === 86) {
        return { label: "Snow", icon: "rain", precip: true, snow: true, warmth: 5 };
    }
    if (code >= 95) return { label: "Thunderstorm", icon: "rain", precip: true, snow: false, warmth: 10 };
    return { label: "Cloudy", icon: "cloud", precip: false, snow: false, warmth: 35 };
}

function hourLabel(iso: string, locale?: string): string {
    const d = new Date(iso);
    const f = new Intl.DateTimeFormat(locale, { hour: "numeric" }).formatToParts(d);
    const h = f.find((p) => p.type === "hour")?.value ?? "";
    const dp =
        f
            .find((p) => p.type === "dayPeriod")
            ?.value?.trim()
            .toLowerCase() ?? "";
    return dp ? `${h} ${dp}` : `${h}:00`;
}

function findHour(
    hourly: WeatherHourly,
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

export type WeatherSummary = { icon: IconName; label: string; detail: string; warmth: number };

export function describe(
    current: WeatherCurrent,
    hourly: WeatherHourly,
    dailyMax: number | undefined,
    now: Date,
    locale?: string,
): WeatherSummary {
    const info = wmo(current.weather_code);
    const base = { icon: info.icon, label: info.label, warmth: info.warmth };
    const nowMs = now.getTime();
    const limitMs = nowMs + 12 * 3600_000;

    if (info.precip) {
        const clear = findHour(hourly, nowMs, limitMs, (code, prob) => code < 51 && prob < 60);
        if (clear) return { ...base, detail: `Clears by ${hourLabel(clear.time, locale)}` };
    } else {
        const wet = findHour(hourly, nowMs, limitMs, (code, prob) => code >= 51 || prob >= 60);
        if (wet) {
            const kind = wmo(wet.code).snow ? "Snow" : "Rain";
            return { ...base, detail: `${kind} from ${hourLabel(wet.time, locale)}` };
        }
    }

    if (dailyMax !== undefined && Number.isFinite(dailyMax)) {
        return { ...base, detail: `High ${Math.round(dailyMax)}°` };
    }
    return { ...base, detail: "" };
}

export function sun(
    daily: WeatherDaily,
    now: Date,
    locale?: string,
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
    const riseParts = parts(riseDate, locale);
    const setParts = parts(setDate, locale);
    const diff = setDate.getTime() - now.getTime();
    const sunsetLine = diff >= 0 ? `Sunset · in ${duration(diff)}` : `Sunset · ${duration(-diff)} ago`;

    return {
        sunrise: {
            main: riseParts.main,
            suffix: riseParts.suffix,
            line: `Sunrise · ${duration(daylightSec * 1000)} of light`,
        },
        sunset: {
            main: setParts.main,
            suffix: setParts.suffix,
            line: sunsetLine,
        },
    };
}
