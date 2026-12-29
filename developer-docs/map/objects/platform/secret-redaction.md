---
type: object
cluster: platform
universe: live # live | leftover | ghost
status: verified
description: What log lines scrub before storage or display, on both the UI and Rust sides
cites: [apps/desktop/src/lib/logCore.ts, apps/desktop/src/lib/log.ts, apps/desktop/src-tauri/src/logging.rs, apps/desktop/tests/unit/lib/logCore.test.ts, apps/desktop/src-tauri/tests/logging.rs]
stamp: 9b2833eb1567
---

# Secret redaction

Two mirrored implementations scrub log data before it is stored in a ring or shown in the Dev tab: `logCore.ts` (UI) and `logging.rs` (Rust). They must stay identical in their key and query lists.

## Why this shape

Logs are kept in memory and shown in Settings → Dev. Redacting at the point a line is recorded means no later consumer can leak a value. The Rust side redacts before `WispLayer` pushes to the ring or emits `log:entry`.

## Shape

What is redacted, per side (both sides use the same rules unless noted):

- **Key names** containing `token`, `secret`, `authorization`, `password`, `verifier`, `credential`, `cookie`, `api_key`, `apikey`: value becomes `"[redacted]"`. Matched case-insensitively. TS: `apps/desktop/src/lib/logCore.ts:30-40` (list), `apps/desktop/src/lib/logCore.ts:59-63` (`isSensitiveKey`), `apps/desktop/src/lib/logCore.ts:89-105` (`redactFields`). Rust: `apps/desktop/src-tauri/src/logging.rs:59-69`, `apps/desktop/src-tauri/src/logging.rs:86-92`, `apps/desktop/src-tauri/src/logging.rs:171-174`.
- **Exact keys** `code` and `state` are always redacted: `apps/desktop/src/lib/logCore.ts:61`, `apps/desktop/src-tauri/src/logging.rs:88`.
- **URL fields** (key `url`): userinfo is stripped, and query params named `access_token`, `refresh_token`, `token`, `code`, `code_verifier`, `client_secret`, `key`, `apikey`, `api_key`, `state`, `latitude`, `longitude` become `[redacted]`. TS: `apps/desktop/src/lib/logCore.ts:42-55` (list), `apps/desktop/src/lib/logCore.ts:69-87` (`sanitizeUrl`). Rust: `apps/desktop/src-tauri/src/logging.rs:83-96`, `apps/desktop/src-tauri/src/logging.rs:99-130`, `apps/desktop/src-tauri/src/logging.rs:177-178`. If the URL does not parse, both sides keep only the part before `?` and redact that text: `apps/desktop/src-tauri/src/logging.rs:128-129`, `apps/desktop/src/lib/logCore.ts:84-85`.
- **Free text** (messages, stacks, string fields): `Bearer <token>` becomes `Bearer [redacted]`. TS: `apps/desktop/src/lib/logCore.ts:57`, `apps/desktop/src/lib/logCore.ts:65-67`. Rust: `apps/desktop/src-tauri/src/logging.rs:132-169`.
- **Where it runs.** UI: message via `apps/desktop/src/lib/log.ts:80`, fields via `apps/desktop/src/lib/log.ts:81` (`redactFields`), stack and message in `normalizeError` (`apps/desktop/src/lib/logCore.ts:114-139`). Rust: message `apps/desktop/src-tauri/src/logging.rs:539`, fields at insert `apps/desktop/src-tauri/src/logging.rs:456-498`, stack `apps/desktop/src-tauri/src/logging.rs:565`.

Gaps the code does not cover:

- Coordinates are redacted only inside URL query strings. A field named `latitude` is not a sensitive key, so a numeric value passes through (`apps/desktop/src/lib/logCore.ts:53-69`, `apps/desktop/src-tauri/src/logging.rs:171-185`).
- Non-string values skip text redaction (`apps/desktop/src-tauri/src/logging.rs:183`, `apps/desktop/src/lib/logCore.ts:100-101`).

## Connected to

- **owns:** none
- **owned-by:** [frontend-log-factory](frontend-log-factory.md) (TS side), [rust-log-layer](rust-log-layer.md) (Rust side)
- **joins:** `http_done` (`apps/desktop/src-tauri/src/logging.rs:219-269`) calls `sanitize_url` on the URL before logging it (`apps/desktop/src-tauri/src/logging.rs:230`).
- **looks-like-but-is-not:** the Dev tab search (`apps/desktop/src/lib/logCore.ts:173-180`) filters already-redacted entries. It does not redact.

## If you change this

- **Hits:** `logCore.ts` and `logging.rs` lists together; `apps/desktop/tests/unit/lib/logCore.test.ts`; `apps/desktop/src-tauri/tests/logging.rs` (tests at lines 9 and 47); [dev-log-tab](dev-log-tab.md) only if you change what a stored entry looks like.
- **Does not hit:** the emitting call sites (`http_done`, `ws_event`, `service_event`). Every field is redacted again by the `WispLayer` collector (`apps/desktop/src-tauri/src/logging.rs:456-570`), so their own code does not change.

## See

- Source: `apps/desktop/src/lib/logCore.ts`, `apps/desktop/src-tauri/src/logging.rs`
- Rules: `apps/desktop/src-tauri/AGENTS.md`
