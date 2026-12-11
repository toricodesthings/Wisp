import assert from "node:assert/strict";
import test from "node:test";
import {
    type LogEntry,
    RING_CAP,
    filterEntries,
    formatEntryJson,
    isAbortError,
    mergeHistory,
    normalizeError,
    pushRing,
    redactFields,
    sanitizeUrl,
} from "../../../src/lib/logCore.ts";

test("sanitizeUrl strips userinfo, tokens, and coordinates while keeping safe params", () => {
    const oauth = sanitizeUrl(
        "https://user:pass@accounts.spotify.com/authorize?code=abc&code_verifier=xyz&state=s1&client_id=pub",
    );
    assert.ok(!oauth.includes("user"));
    assert.ok(!oauth.includes("pass"));
    assert.ok(!oauth.includes("abc"));
    assert.ok(!oauth.includes("xyz"));
    assert.ok(!oauth.includes("s1"));
    assert.ok(oauth.includes("code=[redacted]"));
    assert.ok(oauth.includes("code_verifier=[redacted]"));
    assert.ok(oauth.includes("state=[redacted]"));
    assert.ok(oauth.includes("client_id=pub"));

    const meteo = sanitizeUrl(
        "https://api.open-meteo.com/v1/forecast?latitude=40.71&longitude=-74.00&current=temperature_2m",
    );
    assert.ok(!meteo.includes("40.71"));
    assert.ok(!meteo.includes("-74.00"));
    assert.ok(meteo.includes("latitude=[redacted]"));
    assert.ok(meteo.includes("longitude=[redacted]"));
    assert.ok(meteo.includes("current=temperature_2m"));
});

test("redactFields scrubs sensitive keys and Bearer tokens", () => {
    const clean = redactFields({
        access_token: "secret-1",
        Authorization: "Bearer raw-tok",
        code: "oauth-code",
        url: "https://api.spotify.com/v1/me?access_token=tok&market=US",
        err: "failed with Bearer abc.def.ghi in header",
        status: 200,
        empty: undefined,
    });
    assert.deepEqual(clean, {
        access_token: "[redacted]",
        Authorization: "[redacted]",
        code: "[redacted]",
        url: "https://api.spotify.com/v1/me?access_token=[redacted]&market=US",
        err: "failed with Bearer [redacted] in header",
        status: 200,
    });
});

test("isAbortError detects AbortError cleanly", () => {
    const domAbort = new DOMException("aborted", "AbortError");
    assert.equal(isAbortError(domAbort), true);
    assert.equal(isAbortError(new Error("other")), false);
    assert.equal(isAbortError(null), false);
});

test("normalizeError redacts message/stack and extracts app location", () => {
    const err = new Error("Request failed Bearer secret123");
    err.stack =
        "Error: Request failed Bearer secret123\n    at fetchForecast (http://127.0.0.1:1420/src/lib/modules/weather.svelte.ts:42:11)\n    at main";
    const info = normalizeError(err);
    assert.equal(info.message, "Error: Request failed Bearer [redacted]");
    assert.equal(info.location, "lib/modules/weather.svelte.ts:42");
    assert.ok(info.stack?.includes("Bearer [redacted]"));
    assert.ok(!info.stack?.includes("secret123"));
});

test("pushRing coalesces consecutive duplicate warn/error, never ext, and enforces cap", () => {
    const base: LogEntry = {
        id: "u-1",
        ts: 1000,
        level: "warn",
        side: "ui",
        scope: "weather",
        message: "forecast failed",
    };
    let list = pushRing([], base);
    list = pushRing(list, { ...base, id: "u-2", ts: 2500 });
    assert.equal(list.length, 1);
    assert.equal(list[0].count, 2);
    assert.equal(list[0].ts, 2500);

    const ext: LogEntry = {
        id: "u-3",
        ts: 3000,
        level: "ext",
        side: "ui",
        scope: "weather",
        kind: "http",
        message: "GET forecast",
    };
    list = pushRing(list, ext);
    list = pushRing(list, { ...ext, id: "u-4", ts: 3100 });
    assert.equal(list.length, 3);

    let capped: LogEntry[] = [];
    for (let i = 0; i < RING_CAP + 10; i++) {
        capped = pushRing(capped, { ...ext, id: `u-${i}`, ts: i });
    }
    assert.equal(capped.length, RING_CAP);
    assert.equal(capped[0].id, `u-${RING_CAP + 9}`);
});

test("mergeHistory deduplicates by id and sorts newest-first", () => {
    const a: LogEntry = { id: "r-1", ts: 100, level: "ext", side: "rust", scope: "finance", message: "one" };
    const b: LogEntry = { id: "u-1", ts: 300, level: "warn", side: "ui", scope: "weather", message: "two" };
    const c: LogEntry = { id: "r-2", ts: 200, level: "error", side: "rust", scope: "spotify", message: "three" };
    const merged = mergeHistory([b, a], [a, c]);
    assert.deepEqual(
        merged.map((e) => e.id),
        ["u-1", "r-2", "r-1"],
    );
});

test("filterEntries matches level, side, and substring query across fields and location", () => {
    const rows: LogEntry[] = [
        {
            id: "r-1",
            ts: 1,
            level: "ext",
            side: "rust",
            scope: "finance",
            message: "GET yahoo-spark",
            fields: { service: "yahoo-spark", status: 200 },
        },
        {
            id: "u-1",
            ts: 2,
            level: "error",
            side: "ui",
            scope: "weather",
            message: "Open-Meteo failed",
            location: "weather.svelte.ts:88",
        },
    ];
    assert.equal(filterEntries(rows, { level: "error", side: "all", query: "" }).length, 1);
    assert.equal(filterEntries(rows, { level: "all", side: "rust", query: "" }).length, 1);
    assert.equal(filterEntries(rows, { level: "all", side: "all", query: "yahoo-spark" }).length, 1);
    assert.equal(filterEntries(rows, { level: "all", side: "all", query: "weather.svelte.ts" }).length, 1);
    assert.ok(formatEntryJson(rows[0]).includes('"yahoo-spark"'));
});

test("sanitizeUrl handles queryless URLs and malformed URL strings", () => {
    assert.equal(sanitizeUrl("https://api.example.com/v1/health"), "https://api.example.com/v1/health");
    assert.equal(sanitizeUrl("not a url Bearer secret123?token=abc"), "not a url Bearer [redacted]");
});

test("redactFields returns undefined when empty or all values are undefined", () => {
    assert.equal(redactFields(undefined), undefined);
    assert.equal(redactFields({ a: undefined }), undefined);
    assert.deepEqual(redactFields({ count: 3, ok: true, empty: null }), { count: 3, ok: true, empty: null });
});

test("normalizeError handles non-Error values, empty-message Errors, and circular objects", () => {
    assert.equal(isAbortError(null), false);
    assert.equal(isAbortError("AbortError"), false);

    const emptyErr = new Error("");
    emptyErr.stack = "";
    assert.deepEqual(normalizeError(emptyErr), { message: "Error", location: undefined, stack: undefined });

    assert.deepEqual(normalizeError("Bearer topsecret"), { message: "Bearer [redacted]" });
    assert.deepEqual(normalizeError({ code: 500 }), { message: '{"code":500}' });

    const circular: Record<string, unknown> = {};
    circular.self = circular;
    assert.equal(normalizeError(circular).message, "[object Object]");
});

test("pushRing, mergeHistory, filterEntries, and formatEntryJson handle edge cases", () => {
    const sample: LogEntry = {
        id: "e1",
        ts: 1000,
        level: "warn",
        side: "ui",
        scope: "test",
        message: "boom",
        stack: "at /src/lib/test.ts:10",
    };
    assert.deepEqual(pushRing([], sample, 0), []);
    assert.deepEqual(mergeHistory([sample], [], 0), []);
    const capped = mergeHistory([sample], [{ ...sample, id: "e2", ts: 2000 }], 1);
    assert.equal(capped.length, 1);
    assert.equal(capped[0].id, "e2");

    assert.equal(filterEntries([sample], { level: "all", side: "all", query: "" }).length, 1);
    assert.equal(filterEntries([sample], { level: "all", side: "all", query: "test.ts:10" }).length, 1);
    assert.equal(filterEntries([sample], { level: "all", side: "all", query: "no-match-xyz" }).length, 0);
    assert.ok(formatEntryJson(sample).includes('"id": "e1"'));
});

test("filterEntries rejects mismatched level and side filters and redacts code/state keys", () => {
    assert.deepEqual(redactFields({ code: "123", state: "xyz" }), { code: "[redacted]", state: "[redacted]" });
    const entry: LogEntry = { id: "x", ts: 1, level: "warn", side: "ui", scope: "s", message: "m" };
    assert.equal(filterEntries([entry], { level: "error", side: "all", query: "" }).length, 0);
    assert.equal(filterEntries([entry], { level: "all", side: "rust", query: "" }).length, 0);
});
