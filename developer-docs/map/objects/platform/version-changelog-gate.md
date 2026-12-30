---
type: object
cluster: platform
universe: live # live | leftover | ghost
status: verified
description: Root package.json is the only version; the build fails unless CHANGELOG has its section and short bullets
cites: [package.json, CHANGELOG.md, apps/desktop/release-info.ts, apps/desktop/vite.config.js, apps/desktop/scripts/sync-version.mjs, apps/desktop/src/globals.d.ts, apps/desktop/src/lib/pages/Settings.svelte, apps/desktop/tests/unit/release-info.test.ts, apps/desktop/tests/integration/release-info.test.ts, apps/desktop/package.json, .release-it.json]
stamp: c6f4bb9d0dd7
---

# Version and changelog gate

The version lives in root `package.json`. `release-info.ts` reads it, refuses to continue unless `CHANGELOG.md` has a `## [x.y.z]` section and no bullet is longer than 120 characters, and turns it into the UI label. `sync-version.mjs` copies the number into the Tauri and Cargo files.

## Why this shape

The app's visible version and its changelog must never disagree, so the check runs in the Vite config. A missing changelog section stops the dev server and the build, not just a release step.

## Shape

- `versionLabel` (`apps/desktop/release-info.ts:5-7`): `0.x` versions read as `vX Beta`, others as `vX`.
- `checkChangelog` (`:9-21`): bullets (`- `) over 120 characters throw (`:3`, `:12-16`). The `## [version]` heading must exist (`:18-20`).
- `readReleaseInfo` (`:23-28`): reads root `package.json` and `CHANGELOG.md`, runs the check, returns `{ version, semver }`.
- `apps/desktop/vite.config.js:8` calls `readReleaseInfo` when Vite loads its config, so a failure stops `dev:preview`, `dev:desktop` and `build:frontend` alike. `:47` defines `__WISP_VERSION__` as the label.
- `__WISP_VERSION__` is declared for TypeScript in `apps/desktop/src/globals.d.ts:1`.
- `sync-version.mjs` (run by `apps/desktop/package.json:9` build and by the release hook `.release-it.json:17`) writes `version` into `src-tauri/tauri.conf.json` (`:18-22`), `src-tauri/Cargo.toml` (`:24-35`) and `src-tauri/Cargo.lock` `name = "wisp"` (`:37-43`).
- `CHANGELOG.md` has `## [Unreleased]` at line 7; release-it moves it on release (see [release-flow](release-flow.md)).
- Tests: `apps/desktop/tests/unit/release-info.test.ts:9-12` (labels), `:14-18` (changelog rules), `:5-7` (repo's own files agree).

## Connected to

- **owns:** none
- **owned-by:** none
- **joins:** [release-flow](release-flow.md) (the release commit and hook); the Settings page shows the label (`apps/desktop/src/lib/pages/Settings.svelte:719`).
- **looks-like-but-is-not:** `apps/desktop/package.json` `"version": "0.1.0"`. `sync-version.mjs` never writes it, so it is not the app version.

## If you change this

- **Hits:** root `package.json` `version` (only place to type it); `CHANGELOG.md` section heading; `release-info.ts` and `tests/unit/release-info.test.ts`; `sync-version.mjs` if you add or remove a synced file; `Cargo.lock` package name line; `globals.d.ts` if the define name changes, with the matching `vite.config.js` define.
- **Does not hit:** `apps/desktop/package.json` version. Leave it alone.

## See

- Source: `apps/desktop/release-info.ts`, `apps/desktop/scripts/sync-version.mjs`
- Rules: `AGENTS.md` (Versions and changelog)
