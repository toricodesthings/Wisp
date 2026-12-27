export type LogLevel = "ext" | "warn" | "error";
export type LogSide = "ui" | "rust";
export type LogKind = "http" | "ws" | "service" | "ipc" | "runtime";
export type LogFieldValue = string | number | boolean | null;
export type LogFields = Record<string, LogFieldValue | undefined>;

export type LogEntry = {
    id: string;
    ts: number;
    level: LogLevel;
    side: LogSide;
    scope: string;
    kind?: LogKind;
    message: string;
    fields?: Record<string, LogFieldValue>;
    location?: string;
    stack?: string;
    count?: number;
};

export type LogFilter = {
    level: "all" | LogLevel;
    side: "all" | LogSide;
    query: string;
};

export const RING_CAP = 500;
const COALESCE_WINDOW_MS = 60_000;

const SENSITIVE_KEY_SUBSTRINGS = [
    "token",
    "secret",
    "authorization",
    "password",
    "verifier",
    "credential",
    "cookie",
    "api_key",
    "apikey",
];

const SENSITIVE_QUERY_PARAMS = new Set([
    "access_token",
    "refresh_token",
    "token",
    "code",
    "code_verifier",
    "client_secret",
    "key",
    "apikey",
    "api_key",
    "state",
    "latitude",
    "longitude",
]);

const BEARER_RE = /\bbearer\s+[^\s"',)\]}]+/gi;

export function isSensitiveKey(key: string): boolean {
    const lower = key.toLowerCase();
    if (lower === "code" || lower === "state") return true;
    return SENSITIVE_KEY_SUBSTRINGS.some((needle) => lower.includes(needle));
}

export function redactText(raw: string): string {
    return raw.replace(BEARER_RE, "Bearer [redacted]");
}

export function sanitizeUrl(raw: string): string {
    try {
        const url = new URL(raw);
        url.username = "";
        url.password = "";
        if (url.search) {
            const next = new URLSearchParams();
            for (const [k, v] of url.searchParams.entries()) {
                next.append(k, SENSITIVE_QUERY_PARAMS.has(k.toLowerCase()) ? "[redacted]" : v);
            }
            url.search = next.toString();
            return url.toString().replaceAll("%5Bredacted%5D", "[redacted]");
        }
        return url.toString();
    } catch {
        const withoutQuery = raw.split("?")[0] ?? raw;
        return redactText(withoutQuery);
    }
}

export function redactFields(fields?: LogFields): Record<string, LogFieldValue> | undefined {
    if (!fields) return undefined;
    const out: Record<string, LogFieldValue> = {};
    let hasAny = false;
    for (const [k, v] of Object.entries(fields)) {
        if (v === undefined) continue;
        hasAny = true;
        if (isSensitiveKey(k)) {
            out[k] = "[redacted]";
        } else if (typeof v === "string") {
            out[k] = k.toLowerCase() === "url" ? sanitizeUrl(v) : redactText(v);
        } else {
            out[k] = v;
        }
    }
    return hasAny ? out : undefined;
}

export function isAbortError(err: unknown): boolean {
    if (!err || typeof err !== "object") return false;
    return "name" in err && (err as { name?: unknown }).name === "AbortError";
}

const FRAME_RE = /(?:https?:\/\/[^/\s]+)?(?:\/src\/|file:\/\/\/[^\s)]*\/src\/)([^\s):?]+)(?:\?[^:\s)]*)?:(\d+)/;

function fromError(err: Error): { message: string; location?: string; stack?: string } {
    const base = err.message ? `${err.name}: ${err.message}` : err.name || "Error";
    const lines = (err.stack ?? "")
        .split("\n")
        .map((l) => l.trim())
        .filter(Boolean);
    const frame = lines.map((line) => FRAME_RE.exec(line)).find(Boolean);
    const trimmed = lines.slice(0, 8).join("\n");
    return {
        message: redactText(base),
        location: frame ? `${frame[1]}:${frame[2]}` : undefined,
        stack: trimmed ? redactText(trimmed) : undefined,
    };
}

function describe(value: unknown): string {
    try {
        return JSON.stringify(value) ?? String(value);
    } catch {
        return String(value);
    }
}

export function normalizeError(err: unknown): { message: string; location?: string; stack?: string } {
    if (err instanceof Error) return fromError(err);
    return { message: redactText(typeof err === "string" ? err : describe(err)) };
}

function isRepeat(head: LogEntry, incoming: LogEntry): boolean {
    if (incoming.level === "ext" || Math.abs(incoming.ts - head.ts) > COALESCE_WINDOW_MS) return false;
    return (["side", "scope", "level", "message"] as const).every((key) => head[key] === incoming[key]);
}

export function pushRing(entries: LogEntry[], incoming: LogEntry, cap = RING_CAP): LogEntry[] {
    if (cap <= 0) return [];
    const head = entries[0];
    if (head && isRepeat(head, incoming)) {
        return [{ ...head, ts: incoming.ts, count: (head.count ?? 1) + 1 }, ...entries.slice(1)];
    }
    const next = [incoming, ...entries];
    return next.length > cap ? next.slice(0, cap) : next;
}

export function mergeHistory(current: LogEntry[], history: LogEntry[], cap = RING_CAP): LogEntry[] {
    if (cap <= 0) return [];
    const byId = new Map<string, LogEntry>();
    for (const entry of history) byId.set(entry.id, entry);
    for (const entry of current) byId.set(entry.id, entry);
    const merged = Array.from(byId.values()).sort((a, b) => b.ts - a.ts);
    return merged.length > cap ? merged.slice(0, cap) : merged;
}

function mentions(entry: LogEntry, q: string): boolean {
    const fields = entry.fields ? JSON.stringify(entry.fields) : undefined;
    return [entry.scope, entry.message, entry.location, entry.stack, fields].some((part) =>
        part?.toLowerCase().includes(q),
    );
}

export function filterEntries(entries: LogEntry[], filter: LogFilter): LogEntry[] {
    const q = filter.query.trim().toLowerCase();
    return entries.filter((entry) => {
        if (filter.level !== "all" && entry.level !== filter.level) return false;
        if (filter.side !== "all" && entry.side !== filter.side) return false;
        return !q || mentions(entry, q);
    });
}

export function formatEntryJson(entry: LogEntry | LogEntry[]): string {
    return JSON.stringify(entry, null, 2);
}
