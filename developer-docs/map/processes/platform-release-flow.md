---
type: process
status: verified
description: pnpm release end to end: release-it bumps, rolls the changelog, syncs desktop files, commits and tags
consumes: [../objects/platform/release-flow.md, ../objects/platform/version-changelog-gate.md]
produces: [../objects/platform/version-changelog-gate.md]
cites: [package.json, .release-it.json, apps/desktop/scripts/sync-version.mjs, apps/desktop/release-info.ts, CHANGELOG.md]
stamp: e08231a6d3d6
---

# platform-release-flow

`pnpm release` turns the root version and the changelog into a local release commit and tag, with the desktop's Tauri and Cargo files synced by a hook.

## Input → Movement → Output

The input is the root `package.json` version and a `## [Unreleased]` section in `CHANGELOG.md`, on a clean `main` branch. release-it bumps the version, runs the changelog plugin, then the `after:bump` hook runs `sync-version`, which copies the number into the Tauri and Cargo files. The output is a commit `release vX.Y.Z` and a tag `vX.Y.Z`, with nothing published.

## Why this shape

The hook is the only place the Tauri files get the version, so the version is typed once. Publishing and GitHub releases are off, so a release cannot reach users until someone pushes.

## Steps

1. `package.json:21`: `pnpm release` runs `release-it`.
2. `.release-it.json:7-8`: aborts unless on `main` with a clean working tree.
3. release-it bumps the root `package.json` version (`package.json:3`).
4. `.release-it.json:19-25`: the keep-a-changelog plugin rolls `CHANGELOG.md` into the new version and recreates `[Unreleased]` (`addUnreleased`, `:40`).
5. `.release-it.json:16-18`: `after:bump` runs `pnpm --filter @wisp/desktop sync-version`.
6. `apps/desktop/scripts/sync-version.mjs:18-22`, `:24-35`, `:37-42`: writes `tauri.conf.json`, `Cargo.toml`, `Cargo.lock`.
7. `.release-it.json:4-6`: commits `release vX.Y.Z` and tags `vX.Y.Z`.
8. `.release-it.json:11`, `:14`: no npm publish, no GitHub release.
9. Later builds read the new heading: `apps/desktop/release-info.ts:18-20` throws if `CHANGELOG.md` lacks `## [X.Y.Z]`.

## If you change this

- **Hits:** `.release-it.json`; `sync-version.mjs` target list; `CHANGELOG.md` heading format; `release-info.ts` gate; `tests/unit/release-info.test.ts`.
- **Does not hit:** `apps/desktop/package.json` version. It is never synced and this flow does not touch it.

## See

- Objects: [release-flow](../objects/platform/release-flow.md), [version-changelog-gate](../objects/platform/version-changelog-gate.md)
- Source: `.release-it.json`, `apps/desktop/scripts/sync-version.mjs`
