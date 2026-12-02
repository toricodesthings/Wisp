import { type LogEntry, RING_CAP, mergeHistory, pushRing } from "../logCore.ts";

let entries = $state<LogEntry[]>([]);

export const logStore = {
    get entries() {
        return entries;
    },
    get counts() {
        let ext = 0;
        let warn = 0;
        let error = 0;
        for (const e of entries) {
            if (e.level === "ext") ext++;
            else if (e.level === "warn") warn++;
            else error++;
        }
        return { total: entries.length, ext, warn, error };
    },
    push(entry: LogEntry) {
        entries = pushRing(entries, entry, RING_CAP);
    },
    mergeHistory(history: LogEntry[]) {
        entries = mergeHistory(entries, history, RING_CAP);
    },
    clear() {
        entries = [];
    },
};
