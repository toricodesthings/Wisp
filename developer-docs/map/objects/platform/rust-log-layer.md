---
type: object
cluster: platform
universe: live # live | leftover | ghost
status: verified
description: Rust tracing layer that redacts events into a dev ring and streams them as log:entry
cites: [apps/desktop/src-tauri/src/logging.rs, apps/desktop/src-tauri/src/lib.rs, apps/desktop/src-tauri/Cargo.toml, apps/desktop/src-tauri/tests/logging.rs]
stamp: 511840dd956b
---

# Rust log layer

`logging.rs` is the backend's only log path. In debug builds a `WispLayer` turns `tracing` events into `LogEntry` values, keeps the last 500 in a ring and emits each one as `log:entry`. In release builds it only installs a panic hook.

## Why this shape

A raw fmt layer would print unredacted data. The release comment says so directly: a console could be redirected, so the release build avoids printing at all (`apps/desktop/src-tauri/src/logging.rs:610-615`).

## Shape

- Debug `init`: `EnvFilter` (`WISP_LOG` or `wisp_lib=info,wisp=info,warn`, `apps/desktop/src-tauri/src/logging.rs:573-575`), a compact stderr fmt layer, then `WispLayer` and the panic hook (`apps/desktop/src-tauri/src/logging.rs:577-592`).
- Release `init`: panic hook only (`apps/desktop/src-tauri/src/logging.rs:610-615`). The level cap is compile-time: `tracing` with `release_max_level_warn` (`apps/desktop/src-tauri/Cargo.toml:29`).
- `WispLayer::on_event` (`apps/desktop/src-tauri/src/logging.rs:512`):
  - ERROR → `error`, WARN → `warn`
  - INFO becomes `ext` only if it carries a `kind` field; otherwise dropped (`apps/desktop/src-tauri/src/logging.rs:521-526`)
  - `scope` comes from a field, else the target minus `wisp_lib::`/`wisp::` (`apps/desktop/src-tauri/src/logging.rs:530-537`)
  - `location` is `file:line` (`apps/desktop/src-tauri/src/logging.rs:541-547`)
- `DevSink` (`apps/desktop/src-tauri/src/logging.rs:377-429`): `push` writes the ring and emits `log:entry` (`apps/desktop/src-tauri/src/logging.rs:404-413`). Ids are `r-N` (`apps/desktop/src-tauri/src/logging.rs:415-418`).
- Panic hook logs under scope `runtime` (`apps/desktop/src-tauri/src/logging.rs:334-363`).
- Helpers the rest of the backend calls: `http_done` (`apps/desktop/src-tauri/src/logging.rs:219`: info for 2xx and 404 in debug, warn for other codes, error for transport failures), `ws_event` (`apps/desktop/src-tauri/src/logging.rs:271`), `service_event` (`apps/desktop/src-tauri/src/logging.rs:305`).
- Commands: `log_history` (`apps/desktop/src-tauri/src/logging.rs:621`) and `log_clear` (`apps/desktop/src-tauri/src/logging.rs:633`). `log_history` returns empty in release; `log_clear` does nothing in release.
- Wiring: `logging::init()` (`apps/desktop/src-tauri/src/lib.rs:117`), commands registered (`apps/desktop/src-tauri/src/lib.rs:204-205`), `attach_app` in setup (`apps/desktop/src-tauri/src/lib.rs:218`).
- `LogEntry` (`apps/desktop/src-tauri/src/logging.rs:38-57`) serialises as camelCase with `side: "rust"`, and mirrors the TS type in `logCore.ts`.

## Connected to

- **owns:** [secret-redaction](secret-redaction.md) (Rust half)
- **owned-by:** none
- **joins:** [dev-log-tab](dev-log-tab.md) reads `log_history` and listens to `log:entry` (`apps/desktop/src/lib/platform/log.ts:5-25`); [http-client-pool](http-client-pool.md) calls `http_done` on every request; [frontend-log-factory](frontend-log-factory.md) shares the entry shape.
- **looks-like-but-is-not:** the stderr fmt layer. It is debug-only and prints fields without the `WispLayer` redaction, so it is a developer console, not the Dev tab source.

## If you change this

- **Hits:** `logCore.ts` `LogEntry` and `LogKind` (the serde names must match: `lowercase` levels and kinds, `camelCase` fields); `apps/desktop/src-tauri/tests/logging.rs`; `lib.rs` registration; `pnpm lint:rust` must stay warning-free.
- **Does not hit:** `RING_CAP` on the UI side. `apps/desktop/src/lib/logCore.ts:27` is a separate cap in the Dev store and does not need to match.

## See

- Source: `apps/desktop/src-tauri/src/logging.rs`
- Rules: `apps/desktop/src-tauri/AGENTS.md`
