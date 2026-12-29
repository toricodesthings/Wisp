# Effects: platform

What a change to platform infrastructure hits first. Open the card before editing; the first-order hits are the minimum to change together.

| If you change | Open these cards | First-order hits |
| --- | --- | --- |
| Redaction key or query lists | [secret-redaction](../objects/platform/secret-redaction.md) | `src/lib/logCore.ts`, `src-tauri/src/logging.rs` (same lists), `tests/unit/lib/logCore.test.ts`, `src-tauri/tests/logging.rs` |
| `LogEntry` / `LogKind` / `LogLevel` shape | [rust-log-layer](../objects/platform/rust-log-layer.md), [frontend-log-factory](../objects/platform/frontend-log-factory.md), [dev-log-tab](../objects/platform/dev-log-tab.md) | `logCore.ts` types, `logging.rs` `LogEntry` (serde names), `dev/bridge.ts`, `dev/logStore.svelte.ts` |
| Log ring size (`RING_CAP`) | [rust-log-layer](../objects/platform/rust-log-layer.md), [dev-log-tab](../objects/platform/dev-log-tab.md) | `logging.rs`, `logCore.ts` |
| Dev tab gate or import | [dev-log-tab](../objects/platform/dev-log-tab.md) | `main.ts`, `Settings.svelte:63-69,707`, `tests/e2e/dev-bundle.test.ts` |
| `log_history` / `log_clear` / `log:entry` names | [rust-log-layer](../objects/platform/rust-log-layer.md), [dev-log-tab](../objects/platform/dev-log-tab.md) | `logging.rs`, `lib.rs`, `platform/log.ts`, `dev/bridge.ts` |
| Level filter (`WISP_LOG` default) or `release_max_level_warn` | [rust-log-layer](../objects/platform/rust-log-layer.md) | `logging.rs`, `Cargo.toml` |
| Shared HTTP client settings (timeouts, UA, compression) | [http-client-pool](../objects/platform/http-client-pool.md) | `src-tauri/src/http.rs`, `Cargo.toml`; callers `spotify.rs`, `speedtest.rs`, `finance.rs`, `lyrics.rs` |
| `Singleflight` semantics | [http-client-pool](../objects/platform/http-client-pool.md) | `http.rs`; callers `lyrics.rs`, `finance.rs` (no test exists yet) |
| `logged_send` or `http_done` log mapping | [http-client-pool](../objects/platform/http-client-pool.md), [rust-log-layer](../objects/platform/rust-log-layer.md) | `http.rs`, `logging.rs` |
| Mica constants, blur, or tint values | [backdrop-material](../objects/platform/backdrop-material.md) | `backdrop.rs:4-28, 206-242`, `src-tauri/tests/backdrop.rs` |
| `BackdropSnapshot` fields | [backdrop-material](../objects/platform/backdrop-material.md) | `backdrop.rs`, `platform/backdrop.ts`, `Island.svelte` |
| Backdrop commands or `"backdrop"` event | [backdrop-material](../objects/platform/backdrop-material.md) | `backdrop.rs`, `backdrop.rs:1265,1304`, `platform/backdrop.ts`, `lib.rs` |
| Accent / ink contrast rule or `GROUND` | [accent-contrast](../objects/platform/accent-contrast.md) | `src/lib/accent.ts`, `tests/unit/lib/accent.test.ts`, `Island.svelte` |
| Adding or changing a mascot tint | [accent-contrast](../objects/platform/accent-contrast.md) | `src/lib/mascot/rig.ts` (`TINTS`); the accent test iterates every tint |
| Root version or CHANGELOG heading format | [version-changelog-gate](../objects/platform/version-changelog-gate.md), [release-flow](../objects/platform/release-flow.md) | root `package.json`, `CHANGELOG.md`, `release-info.ts`, `tests/unit/release-info.test.ts`, `.release-it.json` |
| `__WISP_VERSION__` define | [version-changelog-gate](../objects/platform/version-changelog-gate.md) | `vite.config.js`, `src/globals.d.ts`, `Settings.svelte` |
| Files synced by `sync-version` | [version-changelog-gate](../objects/platform/version-changelog-gate.md), [release-flow](../objects/platform/release-flow.md) | `apps/desktop/scripts/sync-version.mjs`, `src-tauri/tauri.conf.json`, `Cargo.toml`, `Cargo.lock` |
| release-it settings or hooks | [release-flow](../objects/platform/release-flow.md) | `.release-it.json`, root `package.json` (`release` script, `release-it` devDependency) |
| `__WISP_PREVIEW__` define or fixture gates | [browser-preview](../objects/platform/browser-preview.md) | `vite.config.js`, `src/globals.d.ts`, `platform/finance.ts`, `modules/system.svelte.ts`, `platform/notes.ts`, `tests/e2e/dev-bundle.test.ts` |
| Windows mirror copy or watch logic | [windows-mirror](../objects/platform/windows-mirror.md) | `apps/desktop/scripts/windows.mjs`, root `package.json` `dev:windows` / `sync:windows` |
| Adding a Wisp UI lint rule | [lint-gates](../objects/platform/lint-gates.md) | `tools/oxlint-wisp.mjs` (export list), `.oxlintrc.json`, `tests/e2e/lint-plugin.test.ts` `RULES`, `tests/fixtures/lint-bad.svelte` |
| jscpd threshold or ignore list | [lint-gates](../objects/platform/lint-gates.md) | `.jscpd.json` |
| Landing site build or port | [landing-site](../objects/platform/landing-site.md) | `apps/landing/` files, root `package.json` (`dev:landing`, `build:landing`) |
