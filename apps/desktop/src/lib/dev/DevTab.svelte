<script lang="ts">
    import Pressable from "../ui/primitives/Pressable.svelte";
    import { type LogEntry, type LogLevel, type LogSide, filterEntries, formatEntryJson } from "../logCore.ts";
    import { logClear } from "../platform/log.ts";
    import { holdFocus } from "../platform/window.ts";
    import type { Layout } from "../settings.ts";
    import Group from "../ui/Group.svelte";
    import Button from "../ui/primitives/Button.svelte";
    import Segmented from "../ui/primitives/Segmented.svelte";
    import Search from "../ui/primitives/Search.svelte";
    import { logStore } from "./logStore.svelte.ts";

    type Props = { layout: Layout };
    let { layout }: Props = $props();

    let level = $state<"all" | LogLevel>("all");
    let side = $state<"all" | LogSide>("all");
    let query = $state("");
    let expandedId = $state<string | null>(null);
    let copied = $state<string | null>(null);
    let copyTimer = 0;

    const LEVEL_ITEMS = $derived<readonly { id: "all" | LogLevel; label: string; hot?: boolean }[]>([
        { id: "all", label: "All" },
        { id: "ext", label: "External" },
        { id: "warn", label: "Warn" },
        { id: "error", label: "Error", hot: logStore.counts.error > 0 },
    ]);

    const SIDE_ITEMS: readonly { id: "all" | LogSide; label: string }[] = [
        { id: "all", label: "All" },
        { id: "ui", label: "UI" },
        { id: "rust", label: "Rust" },
    ];

    const filtered = $derived(filterEntries(logStore.entries, { level, side, query }));

    function formatTime(ts: number): string {
        const d = new Date(ts);
        const hh = String(d.getHours()).padStart(2, "0");
        const mm = String(d.getMinutes()).padStart(2, "0");
        const ss = String(d.getSeconds()).padStart(2, "0");
        const ms = String(d.getMilliseconds()).padStart(3, "0");
        return `${hh}:${mm}:${ss}.${ms}`;
    }

    function copyPayload(id: string, payload: LogEntry | LogEntry[]) {
        void navigator.clipboard?.writeText(formatEntryJson(payload)).then(() => {
            copied = id;
            clearTimeout(copyTimer);
            copyTimer = window.setTimeout(() => {
                if (copied === id) copied = null;
            }, 1500);
        });
    }

    function clearAll() {
        logStore.clear();
        expandedId = null;
        void logClear();
    }
</script>

<div class={["dev-tab", layout]}>
    <div class="bar">
        <Segmented items={LEVEL_ITEMS} value={level} label="Filter by level" size="xs" onchange={(v) => (level = v)} />
        <div class="bar-end">
            <Segmented
                items={SIDE_ITEMS}
                value={side}
                label="Filter by source"
                size="xs"
                onchange={(v) => (side = v)}
            />
            <div class="actions">
                <Button size="chip" disabled={filtered.length === 0} onclick={() => copyPayload("all", filtered)}>
                    {copied === "all" ? "Copied" : "Copy"}
                </Button>
                <Button size="chip" disabled={logStore.entries.length === 0} onclick={clearAll}>Clear</Button>
            </div>
        </div>
    </div>

    <div class="search-wrap">
        <Search
            bind:value={query}
            placeholder="Filter scope, service, error"
            label="Filter logs"
            onfocus={() => holdFocus(true)}
            onblur={() => holdFocus(false)}
        />
    </div>

    <Group>
        <div class="list">
            {#if filtered.length === 0}
                <div class="empty">
                    {logStore.entries.length === 0 ? "No events yet" : "No matching events"}
                </div>
            {:else}
                {#each filtered as entry (entry.id)}
                    {const open = $derived(expandedId === entry.id)}
                    <div class="entry">
                        <Pressable
                            class="row log-row"
                            aria-expanded={open}
                            onclick={() => (expandedId = open ? null : entry.id)}
                        >
                            <span class={["dot", entry.level]} aria-hidden="true"></span>
                            <span class="time">{formatTime(entry.ts)}</span>
                            <span class="tag">{entry.side} · {entry.scope}</span>
                            <span class="msg truncate">{entry.message}</span>
                            {#if entry.count && entry.count > 1}
                                <span class="count">×{entry.count}</span>
                            {/if}
                        </Pressable>

                        {#if open}
                            <div class="detail">
                                {#if entry.location}
                                    <div class="kv">
                                        <span class="k">location</span>
                                        <span class="v">{entry.location}</span>
                                    </div>
                                {/if}
                                {#if entry.kind}
                                    <div class="kv">
                                        <span class="k">kind</span>
                                        <span class="v">{entry.kind}</span>
                                    </div>
                                {/if}
                                {#if entry.fields}
                                    {#each Object.entries(entry.fields) as [k, v] (k)}
                                        <div class="kv">
                                            <span class="k">{k}</span>
                                            <span class="v">{String(v)}</span>
                                        </div>
                                    {/each}
                                {/if}
                                {#if entry.stack}
                                    <pre class="stack">{entry.stack}</pre>
                                {/if}
                                <div class="detail-actions">
                                    <Button size="chip" onclick={() => copyPayload(entry.id, entry)}>
                                        {copied === entry.id ? "Copied" : "Copy entry"}
                                    </Button>
                                </div>
                            </div>
                        {/if}
                    </div>
                {/each}
            {/if}
        </div>
    </Group>
</div>

<style>
    .dev-tab {
        display: flex;
        flex-direction: column;
        gap: 10px;
        width: 100%;
        font-family: var(--font-sans);
    }

    .bar {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        justify-content: space-between;
        gap: 8px;
    }

    .bar-end {
        display: flex;
        align-items: center;
        gap: 6px;
        flex-wrap: wrap;
    }

    .actions {
        display: inline-flex;
        align-items: center;
        gap: 4px;
    }

    .search-wrap {
        display: flex;
        width: 100%;
    }

    .list {
        max-height: 280px;
        overflow-y: auto;
        overscroll-behavior: contain;
        scrollbar-width: thin;
        scrollbar-color: var(--glass-edge) transparent;
    }

    .empty {
        padding: 20px 12px;
        text-align: center;
        font-size: var(--t-xs);
        color: var(--ink-muted);
    }

    .entry + .entry {
        border-top: 1px solid var(--glass-edge);
    }

    :global(.pressable.log-row) {
        width: 100%;
        padding: 7px 10px;
        border-radius: var(--r-tile);
        gap: 8px;
        text-align: left;
        cursor: pointer;
        font-size: var(--t-xs);
        line-height: 1.3;
        color: var(--ink);
    }

    .dot {
        flex: none;
        width: 6px;
        height: 6px;
        border-radius: 999px;
    }

    .dot.ext {
        background: var(--sys-cool);
    }

    .dot.warn {
        background: var(--sys-warm);
    }

    .dot.error {
        background: var(--fin-down);
    }

    .time {
        flex: none;
        font-size: var(--t-xs);
        color: var(--ink-muted);
        font-variant-numeric: tabular-nums;
    }

    .tag {
        flex: none;
        font-size: var(--t-xs);
        color: var(--ink-soft);
    }

    .msg {
        flex: 1;
        min-width: 0;
        color: var(--ink);
    }

    .count {
        flex: none;
        padding: 1px 6px;
        border-radius: 999px;
        background: var(--card);
        color: var(--ink-soft);
        font-size: var(--t-xs);
        font-variant-numeric: tabular-nums;
    }

    .detail {
        display: flex;
        flex-direction: column;
        gap: 4px;
        margin: 2px 6px 8px;
        padding: 8px 10px;
        border-radius: var(--r-tile);
        background: var(--card);
        font-size: var(--t-xs);
        user-select: text;
    }

    .kv {
        display: flex;
        gap: 8px;
        align-items: baseline;
    }

    .k {
        flex: none;
        color: var(--ink-muted);
    }

    .v {
        min-width: 0;
        color: var(--ink);
        word-break: break-word;
        font-variant-numeric: tabular-nums;
    }

    .stack {
        margin: 4px 0 0;
        padding: 6px 8px;
        border-radius: var(--r-tile);
        background: var(--item);
        color: var(--ink-soft);
        font-family: var(--font-sans);
        font-size: var(--t-xs);
        line-height: 1.4;
        max-height: 110px;
        overflow: auto;
        white-space: pre-wrap;
        word-break: break-word;
        user-select: text;
    }

    .detail-actions {
        display: flex;
        justify-content: flex-end;
        margin-top: 4px;
    }
</style>
