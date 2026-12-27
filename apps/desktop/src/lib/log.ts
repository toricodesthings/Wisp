import {
    type LogEntry,
    type LogFields,
    type LogKind,
    type LogLevel,
    normalizeError,
    redactFields,
    redactText,
} from "./logCore";

export type { LogEntry, LogFields, LogFilter, LogKind, LogLevel, LogSide } from "./logCore";
export { isAbortError } from "./logCore";

type DevSink = (entry: LogEntry) => void;

const STARTUP_BUFFER_CAP = 200;
let seq = 0;
let devSink: DevSink | null = null;
let startupQueue: LogEntry[] = [];
let handlersInstalled = false;

export function emitToConsole(entry: LogEntry): void {
    if (!import.meta.env.DEV) return;
    const tag = `[${entry.side}][${entry.scope}]`;
    const line = entry.location ? `${tag} ${entry.message} (${entry.location})` : `${tag} ${entry.message}`;
    const extra: Record<string, unknown> = {};
    if (entry.fields) extra.fields = entry.fields;
    if (entry.stack) extra.stack = entry.stack;
    const hasExtra = Object.keys(extra).length > 0;
    if (entry.level === "error") {
        if (hasExtra) console.error(line, extra);
        else console.error(line);
    } else if (entry.level === "warn") {
        if (hasExtra) console.warn(line, extra);
        else console.warn(line);
    } else {
        if (hasExtra) console.info(line, extra);
        else console.info(line);
    }
}

export function setDevSink(sink: DevSink): void {
    if (!import.meta.env.DEV) return;
    devSink = sink;
    if (startupQueue.length > 0) {
        const pending = startupQueue;
        startupQueue = [];
        for (const entry of pending) sink(entry);
    }
}

type RecordOptions = { kind?: LogKind; fields?: LogFields; err?: unknown };

/** A `kind` passed inside the fields names the entry's kind rather than staying a field. */
function liftKind(opts: RecordOptions | undefined): { kind?: LogKind; fields?: LogFields } {
    const fields: LogFields | undefined = opts?.fields ? { ...opts.fields } : undefined;
    let kind = opts?.kind;
    if (fields && "kind" in fields) {
        if (!kind && typeof fields.kind === "string") kind = fields.kind as LogKind;
        delete fields.kind;
    }
    return { kind, fields };
}

function withError(fields: LogFields | undefined, message: string | undefined): LogFields | undefined {
    if (message === undefined || (fields && "err" in fields)) return fields;
    return { ...fields, err: message };
}

function record(level: LogLevel, scope: string, message: string, opts?: RecordOptions): void {
    const errInfo = opts?.err !== undefined ? normalizeError(opts.err) : undefined;
    const { kind, fields } = liftKind(opts);
    dispatch({
        id: `u-${++seq}`,
        ts: Date.now(),
        level,
        side: "ui",
        scope,
        kind,
        message: redactText(message),
        fields: redactFields(withError(fields, errInfo?.message)),
        location: errInfo?.location,
        stack: errInfo?.stack,
    });
}

function dispatch(entry: LogEntry): void {
    if (!import.meta.env.DEV) return;
    emitToConsole(entry);
    if (devSink) {
        devSink(entry);
    } else {
        startupQueue.push(entry);
        if (startupQueue.length > STARTUP_BUFFER_CAP) {
            startupQueue.shift();
        }
    }
}

export function createLogger(scope: string) {
    return {
        ext(service: string, message: string, fields?: LogFields): void {
            if (!import.meta.env.DEV) return;
            const kind = (typeof fields?.kind === "string" ? fields.kind : "http") as LogKind;
            record("ext", scope, message, { kind, fields: { service, ...fields } });
        },
        warn(message: string, fields?: LogFields, err?: unknown): void {
            record("warn", scope, message, { fields, err });
        },
        error(message: string, err?: unknown, fields?: LogFields): void {
            record("error", scope, message, { fields, err });
        },
    };
}

export function installGlobalErrorHandlers(): void {
    if (handlersInstalled || typeof window === "undefined") return;
    handlersInstalled = true;
    const runtimeLog = createLogger("runtime");
    window.addEventListener("error", (event) => {
        // Browsers fire this when an observer's resize sets off another observer in one frame; nothing failed.
        if (event.message.startsWith("ResizeObserver loop")) return;
        const err = event.error ?? event.message ?? "Uncaught error";
        runtimeLog.error("Uncaught window error", err, { kind: "runtime" });
    });
    window.addEventListener("unhandledrejection", (event) => {
        runtimeLog.error("Unhandled promise rejection", event.reason, { kind: "runtime" });
    });
}
