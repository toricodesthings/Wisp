import { emitToConsole, setDevSink } from "../log.ts";
import { logHistory, onRustLog } from "../platform/log.ts";
import { logStore } from "./logStore.svelte.ts";

let started = false;

export function startDevLogging(): void {
    if (started) return;
    started = true;
    setDevSink((entry) => logStore.push(entry));
    void logHistory().then((rows) => logStore.mergeHistory(rows));
    onRustLog((entry) => {
        logStore.push(entry);
        emitToConsole(entry);
    });
}
