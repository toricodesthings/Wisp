---
type: object
cluster: platform
universe: live # live | leftover | ghost
status: verified
description: release-it config: main-only, clean tree, changelog roll-over, version commit and tag, no publish
cites: [package.json, .release-it.json, apps/desktop/scripts/sync-version.mjs, apps/desktop/release-info.ts, CHANGELOG.md, apps/desktop/package.json]
stamp: 63bb593dcb55
---

# Release flow

`pnpm release` runs `release-it` from the root. It bumps the root version, rolls the changelog's `[Unreleased]` section into the new version, syncs the desktop files, and commits and tags. It does not publish to npm or create a GitHub release.

## Why this shape

The version and changelog are the only inputs a release needs, so the config keeps them in one place (`.release-it.json`) and delegates the Tauri files to `sync-version.mjs` through a hook. Publishing is off, so a release is a local commit and tag.

## Shape

- Script: `package.json:21` (`"release": "release-it"`). Devtools: `release-it` (`:29`) and `@release-it/keep-a-changelog` (`:24`).
- Guards: `requireBranch: "main"` and `requireCleanWorkingDir: true` (`.release-it.json:7-8`).
- Git naming: commit `release v${version}` (`.release-it.json:4`), tag `v${version}` (`:5`), tag annotation `Wisp v${version}` (`:6`).
- Publishing off: `npm.publish: false` (`.release-it.json:11`), `github.release: false` (`:14`).
- Hook: `after:bump` runs `pnpm --filter @wisp/desktop sync-version` (`.release-it.json:17`), which runs `apps/desktop/scripts/sync-version.mjs`. The hook is the only thing that updates the Tauri and Cargo files.
- Changelog plugin: `filename: CHANGELOG.md` (`.release-it.json:21`), `addUnreleased: true` (`:22`) so a fresh `[Unreleased]` section is recreated, `head: "main"` (`:23`).
- The gate in `release-info.ts` (`checkChangelog`) runs whenever Vite loads its config, so a changelog without the new `## [x.y.z]` heading fails the next build; see [version-changelog-gate](version-changelog-gate.md).
- Desktop build also runs the sync: `apps/desktop/package.json:9` (`build`).

## Connected to

- **owns:** none
- **owned-by:** none
- **joins:** [version-changelog-gate](version-changelog-gate.md) (the rule the release must satisfy).
- **looks-like-but-is-not:** `pnpm build` (`package.json:17`, turbo). It runs `sync-version` through the desktop build but never bumps, commits or tags.

## If you change this

- **Hits:** `.release-it.json`; root `package.json` version field; `CHANGELOG.md` heading style (the keep-a-changelog plugin parses it); `sync-version.mjs` and its target files; `tests/unit/release-info.test.ts` if the heading rule changes.
- **Does not hit:** `apps/desktop/package.json` version (not synced, not bumped by release-it).
- **Note:** agents must not run `pnpm release` unless the user asks. The rule is in the root `AGENTS.md` (Versions and changelog).

## See

- Source: `.release-it.json`, `package.json`, `apps/desktop/scripts/sync-version.mjs`
- Rules: `AGENTS.md` (Versions and changelog)
