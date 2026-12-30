---
type: object
cluster: machine
universe: live
status: verified
description: Pinned PawnIO setup and modules, SHA-256 checked on fetch, bundled on Windows
cites: [apps/desktop/scripts/fetch-pawnio.mjs, apps/desktop/src-tauri/tauri.windows.conf.json, apps/desktop/src-tauri/resources/.gitignore, apps/desktop/src-tauri/src/sensors/service.rs, apps/desktop/package.json, apps/desktop/src-tauri/build.rs, apps/desktop/src-tauri/tauri.conf.json]
stamp: c17f5401aee7
---

# PawnIO bundle

The third-party PawnIO driver files Wisp ships on Windows: the setup exe and two driver modules, pinned by version and SHA-256 in `scripts/fetch-pawnio.mjs`, fetched into the git-ignored `src-tauri/resources/pawnio/` and bundled under `pawnio/` beside Wisp.

## Why this shape

The bytes are pinned and checked, so a changed download fails the build rather than shipping. The files are shipped unmodified, as separate programs, so the GPL and LGPL terms stay with those files.

## Shape

- Pins: setup 2.2.0 with URL and SHA-256 (`apps/desktop/scripts/fetch-pawnio.mjs:8-11`); modules 0.2.12 with URL, SHA-256 and the files `AMDFamily17.bin`, `IntelMSR.bin`, `COPYING` (`:12-16`).
- Fetch runs only on `win32` and only when a file is missing (`:30`). Each download is checked; a mismatch throws (`:21-28`, `:26`).
- The modules zip is extracted with Windows' `System32\tar.exe` (`:36-42`) and deleted (`:43`).
- Build hooks: `apps/desktop/package.json` runs it in `dev` (`:7`) and `build` (`:9`).
- Bundling: `apps/desktop/src-tauri/tauri.windows.conf.json:6-12` maps the four files to `pawnio/` and ships `THIRD_PARTY_NOTICES.md`. `resources/.gitignore` ignores `/pawnio/`.
- Runtime use: the service's install runs `pawnio/PawnIO_setup.exe -install -silent` from beside Wisp (`apps/desktop/src-tauri/src/sensors/service.rs:178-183`, `:187-188`) and copies the two `.bin` files to Program Files (`:204-209`).
- Notices: `THIRD_PARTY_NOTICES.md:5-15` lists the setup (GPL-2.0 with a device-interface exception) and the modules (LGPL-2.1).

## Connected to

- **owns:** none
- **owned-by:** none
- **joins:** [sensor-service](sensor-service.md) (installs and loads them); [sensor-build-fingerprint](sensor-build-fingerprint.md) (pins are hashed into BUILD); [sensor-elevation](sensor-elevation.md)
- **looks-like-but-is-not:** `apps/desktop/src-tauri/tauri.conf.json`, which has no resources; the Windows overlay does the bundling

## If you change this

- **Hits:** `fetch-pawnio.mjs` (URLs, hashes, file list); `THIRD_PARTY_NOTICES.md` (the same versions and licence text, per the repo rule that pins and notices move together); `tauri.windows.conf.json` (bundled names must match the files `fetch` writes); `sensors/service.rs` (`MODULES`, setup path); `build.rs` input list (the script is hashed).
- **Does not hit:** `tauri.conf.json`; the Linux build, where the script does nothing.

## See

- Source: `apps/desktop/scripts/fetch-pawnio.mjs`
- Rules: `AGENTS.md` (repo root, "Commands")
