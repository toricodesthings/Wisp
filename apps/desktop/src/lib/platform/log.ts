import { invoke, isTauri } from "@tauri-apps/api/core";
import { listen } from "@tauri-apps/api/event";
import type { LogEntry } from "../logCore";

export async function logHistory(): Promise<LogEntry[]> {
    if (!isTauri()) return [];
    try {
        return await invoke<LogEntry[]>("log_history");
    } catch {
        return [];
    }
}

export async function logClear(): Promise<void> {
    if (!isTauri()) return;
    try {
        await invoke("log_clear");
    } catch {
        // Best-effort clear of dev ring buffer.
    }
}

export function onRustLog(handler: (entry: LogEntry) => void): (() => void) | undefined {
    if (!isTauri()) return;
    const off = listen<LogEntry>("log:entry", (event) => handler(event.payload));
    return () => void off.then((unlisten) => unlisten());
}
