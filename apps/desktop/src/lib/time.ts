export type HourFormat = "12h" | "24h";
export type ClockFormat = "auto" | HourFormat;

const formatters = new Map<string, Intl.DateTimeFormat>();

/** One formatter per locale and options; building one costs far more than formatting with it. */
export function formatter(locale: string | undefined, options: Intl.DateTimeFormatOptions): Intl.DateTimeFormat {
    const key = `${locale ?? ""}|${JSON.stringify(options)}`;
    let f = formatters.get(key);
    if (!f) {
        f = new Intl.DateTimeFormat(locale, options);
        formatters.set(key, f);
    }
    return f;
}

export function hourCycle(format?: ClockFormat): "h12" | "h23" | undefined {
    if (format === "12h") return "h12";
    if (format === "24h") return "h23";
    return undefined;
}

export function resolveHourFormat(format: ClockFormat, locale?: string): HourFormat {
    if (format === "12h" || format === "24h") return format;
    return formatter(locale, { hour: "numeric" }).resolvedOptions().hour12 ? "12h" : "24h";
}

export function parts(
    date: Date,
    locale?: string,
    format?: ClockFormat,
): { main: string; suffix: string; seconds: string } {
    const formatted = formatter(locale, {
        hour: "numeric",
        minute: "2-digit",
        hourCycle: hourCycle(format),
    }).formatToParts(date);
    let suffix = "";
    const mainParts: string[] = [];
    for (const p of formatted) {
        if (p.type === "dayPeriod") {
            suffix = p.value.trim().toLowerCase();
        } else {
            mainParts.push(p.value);
        }
    }
    const main = mainParts.join("").trim();
    const seconds = String(date.getSeconds()).padStart(2, "0");
    return { main, suffix, seconds };
}

export function dateLine(date: Date, locale?: string): string {
    const weekday = formatter(locale, { weekday: "long" }).format(date);
    const month = formatter(locale, { month: "long" }).format(date);
    return `${weekday} · ${date.getDate()} ${month}`;
}

export function clockDate(date: Date, locale?: string): string {
    const weekday = formatter(locale, { weekday: "long" }).format(date);
    const month = formatter(locale, { month: "long" }).format(date);
    return `${weekday}, ${date.getDate()} ${month}`;
}

export function shortDate(date: Date, locale?: string): string {
    const weekday = formatter(locale, { weekday: "short" }).format(date);
    return `${weekday} ${date.getDate()}`;
}

export function zoneLabel(tz?: string, locale?: string): string {
    const zone = tz ?? Intl.DateTimeFormat().resolvedOptions().timeZone;
    const city = (zone.split("/").pop() ?? zone).replaceAll("_", " ");
    const name =
        formatter(locale, { timeZone: zone, timeZoneName: "longGeneric" })
            .formatToParts(new Date())
            .find((p) => p.type === "timeZoneName")?.value ?? zone;
    return `${city} · ${name}`;
}

export function duration(ms: number): string {
    const totalMin = Math.max(0, Math.round(ms / 60_000));
    const h = Math.floor(totalMin / 60);
    const m = totalMin % 60;
    if (h > 0 && m > 0) return `${h} h ${m} min`;
    if (h > 0) return `${h} h`;
    return `${m} min`;
}

export function clockText(ms: number, opts?: { centis?: boolean }): { main: string; centis: string } {
    const clamped = Math.max(0, ms);
    const totalSec = Math.floor(clamped / 1000);
    const h = Math.floor(totalSec / 3600);
    const m = Math.floor((totalSec % 3600) / 60);
    const s = totalSec % 60;
    const main =
        h > 0
            ? `${h}:${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`
            : `${m}:${String(s).padStart(2, "0")}`;
    const centis = opts?.centis ? `.${String(Math.floor((clamped % 1000) / 10)).padStart(2, "0")}` : "";
    return { main, centis };
}
