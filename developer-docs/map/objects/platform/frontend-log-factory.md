---
type: object
cluster: platform
universe: live # live | leftover | ghost
status: verified
description: The one UI logger: createLogger(scope) with ext/warn/error, redaction, dev-only sink
cites: [apps/desktop/src/lib/log.ts, apps/desktop/src/lib/logCore.ts, apps/desktop/src/main.ts, apps/desktop/src/lib/platform/log.ts, apps/desktop/src/lib/dev/bridge.ts, apps/desktop/tests/unit/lib/logCore.test.ts, apps/desktop/tests/e2e/dev-bundle.test.ts, .oxlintrc.json]
stamp: 3df380d33e80
---

# Frontend log factory

The product calls it "logging"; the code is `createLogger` in `log.ts`, backed by the pure `logCore.ts`. Every UI log line goes through it.

## Why this shape

Oxlint bans `console.*` in `src/` except here, so all UI output passes one redaction path and one dev sink. Outside a dev build nothing is recorded.

## Shape

- `createLogger(scope)` returns `ext`, `warn`, `error`: `apps/desktop/src/lib/log.ts:100-114`.
- `ext` is dev-only, defaults `kind` to `"http"` and puts `service` into the fields: `log.ts:102-106`.
- All three call `record`: `log.ts:70-85`. It redacts the message and fields (`log.ts:80-81`) and normalises errors via `normalizeError` (`apps/desktop/src/lib/logCore.ts:137`).
- `dispatch` returns early when not `import.meta.env.DEV`: `log.ts:88`. So `warn` and `error` are no-ops in production too.
- Before a sink is attached, entries wait in a 200-entry queue: `log.ts:16`, `log.ts:94`. `setDevSink` flushes it: `log.ts:42-50`.
- `emitToConsole` prints `[side][scope] message (location)`: `log.ts:22-40`.
- `installGlobalErrorHandlers` logs `window` errors and unhandled rejections: `log.ts:116-128`. It drops `ResizeObserver loop` noise: `log.ts:122`.
- `apps/desktop/src/main.ts:9` installs the handlers at boot. `apps/desktop/src/main.ts:10-12` loads the dev bridge only under DEV.
- `LogEntry`, `LogLevel` (`ext|warn|error`), `LogKind` (`http|ws|service|ipc|runtime`): `apps/desktop/src/lib/logCore.ts:1-25`. `pushRing` coalesces repeats of the same warn/error within 60 s: `apps/desktop/src/lib/logCore.ts:147-155`.
- `log.ts` `dispatch` hands entries to `devSink`, which `bridge.ts` sets at `apps/desktop/src/lib/dev/bridge.ts:10`.

## Connected to

- **owns:** [secret-redaction](secret-redaction.md) (the redaction helpers live in `logCore.ts`)
- **owned-by:** none
- **joins:** [dev-log-tab](dev-log-tab.md) through `setDevSink`; [rust-log-layer](rust-log-layer.md) through the shared `LogEntry` shape; `apps/desktop/src/lib/platform/log.ts:5-25` is the IPC side that reads Rust history.
- **looks-like-but-is-not:** `platform/log.ts` is not a logger. It only invokes `log_history`, `log_clear` and listens for `log:entry`.

## If you change this

- **Hits:** `apps/desktop/src/lib/logCore.ts`; `apps/desktop/tests/unit/lib/logCore.test.ts`; the matching key lists in [rust-log-layer](rust-log-layer.md) (`logging.rs`); `apps/desktop/tests/e2e/dev-bundle.test.ts:31` if you add a token that must stay out of production; `dev/bridge.ts`.
- **Does not hit:** the `console.*` ban. It is enforced by the `apps/*/src/**` override at `.oxlintrc.json:33-35` (repo root), with `log.ts` re-enabled at `.oxlintrc.json:91-94`, not by this file.

## See

- Source: `apps/desktop/src/lib/log.ts`
- Rules: `apps/desktop/AGENTS.md`
