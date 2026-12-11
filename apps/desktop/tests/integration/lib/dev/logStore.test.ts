import assert from "node:assert/strict";
import { test } from "node:test";
import type { LogEntry } from "../../../../src/lib/logCore.ts";
import { loadSvelteModule } from "../../../support/svelteModule.ts";

interface LogStore {
    readonly entries: LogEntry[];
    readonly counts: { total: number; ext: number; warn: number; error: number };
    push(entry: LogEntry): void;
    mergeHistory(history: LogEntry[]): void;
    clear(): void;
}

test("logStore tracks entries, counts by level, merges history newest-first, and clears", async () => {
    const { mod, cleanup } = await loadSvelteModule<{ logStore: LogStore }>(
        new URL("../../../../src/lib/dev/logStore.svelte.ts", import.meta.url),
    );
    try {
        const { logStore } = mod;
        logStore.clear();
        assert.deepEqual(logStore.counts, { total: 0, ext: 0, warn: 0, error: 0 });

        logStore.push({ id: "1", ts: 100, level: "ext", side: "ui", scope: "weather", message: "GET" });
        logStore.push({ id: "2", ts: 200, level: "warn", side: "ui", scope: "notes", message: "retry" });
        logStore.push({ id: "3", ts: 300, level: "error", side: "rust", scope: "http", message: "timeout" });
        assert.deepEqual(logStore.counts, { total: 3, ext: 1, warn: 1, error: 1 });

        logStore.mergeHistory([
            { id: "0", ts: 50, level: "ext", side: "rust", scope: "startup", message: "init" },
            { id: "3", ts: 300, level: "error", side: "rust", scope: "http", message: "timeout" },
        ]);
        assert.equal(logStore.entries.length, 4);
        assert.equal(logStore.entries[0].id, "3");
        assert.equal(logStore.entries[3].id, "0");

        logStore.clear();
        assert.equal(logStore.entries.length, 0);
    } finally {
        cleanup();
    }
});
