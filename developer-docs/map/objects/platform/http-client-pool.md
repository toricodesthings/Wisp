---
type: object
cluster: platform
universe: live # live | leftover | ghost
status: verified
description: The one lazy reqwest pool for stateless calls, logged_send, and Singleflight dedupe
cites: [apps/desktop/src-tauri/src/http.rs, apps/desktop/src-tauri/src/lyrics.rs, apps/desktop/src-tauri/src/finance.rs, apps/desktop/src-tauri/src/spotify.rs, apps/desktop/src-tauri/src/speedtest.rs, apps/desktop/src-tauri/Cargo.toml]
stamp: 34ad152efa36
---

# HTTP client pool

`http.rs` gives the backend one lazily built `reqwest` client for stateless calls, a `logged_send` wrapper that logs every response, and `Singleflight`, which merges concurrent identical work. Yahoo Finance is the exception and keeps its own client.

## Why this shape

Building a TLS context at boot would slow cold start, so the client is created on first use (`OnceLock`), per the doc comment at `apps/desktop/src-tauri/src/http.rs:8`. Identical concurrent requests, such as two panels asking for the same chart, should cost one round trip (`Singleflight`).

## Shape

- `client()` (`apps/desktop/src-tauri/src/http.rs:9-20`): user agent `Wisp/<version>` (`:13`), connect timeout 5 s (`:14`), idle pool 60 s (`:15`), TCP keepalive 30 s (`:16`). Gzip and brotli come from the `reqwest` features (`apps/desktop/src-tauri/Cargo.toml:22`).
- `logged_send` (`apps/desktop/src-tauri/src/http.rs:22-55`): sends, times the call, and reports the status or error to `logging::http_done` (`:32-40`, `:44-51`). It returns the response unchanged.
- `Singleflight<K, T>` (`apps/desktop/src-tauri/src/http.rs:58-83`): `run(key, work)` puts a `OnceCell` per key into a map. Callers with the same key await the same cell. The entry is removed once it resolves (`:77-80`), so later calls run fresh.
- Callers of `Singleflight`: `apps/desktop/src-tauri/src/lyrics.rs:62` (field) with `flight.run` at `:89` (lookup per key), and `apps/desktop/src-tauri/src/finance.rs:957` (field) with `chart_flight.run` at `apps/desktop/src-tauri/src/finance.rs:1718`.
- Callers of `client()`: `apps/desktop/src-tauri/src/spotify.rs:638`, `:727` and `:865`, `apps/desktop/src-tauri/src/speedtest.rs:366`, `apps/desktop/src-tauri/src/lyrics.rs:579`, `apps/desktop/src-tauri/src/finance.rs:1026-1027` (`stateless_get`).
- Yahoo: `FinanceState` holds its own `OnceLock<reqwest::Client>` (`apps/desktop/src-tauri/src/finance.rs:955`), built in `yahoo_http` (`apps/desktop/src-tauri/src/finance.rs:984-986`).

## Connected to

- **owns:** none
- **owned-by:** none
- **joins:** [rust-log-layer](rust-log-layer.md) (`http_done` is the log sink for every request); `music/lyrics` and the finance backend call through it.
- **looks-like-but-is-not:** `Singleflight` is not a cache. Nothing is kept after the work finishes, so it only dedupes in-flight calls. Caching lives in the callers (`finance.rs` `charts: Mutex<ChartCache>`).

## If you change this

- **Hits:** `http.rs` itself; every `client()` caller (`spotify.rs`, `speedtest.rs`, `finance.rs`, `lyrics.rs`); `apps/desktop/src-tauri/Cargo.toml:22` if you change compression; `logging::http_done` status mapping for log levels.
- **Does not hit:** Yahoo's client (`apps/desktop/src-tauri/src/finance.rs:984-986`). Changing the shared pool does not change Yahoo's timeouts or user agent.
- **Note:** no integration test covers `http.rs`; `Singleflight` has no test in `src-tauri/tests/`. Add one before relying on it for a new caller.

## See

- Source: `apps/desktop/src-tauri/src/http.rs`
- Rules: `apps/desktop/src-tauri/AGENTS.md`
