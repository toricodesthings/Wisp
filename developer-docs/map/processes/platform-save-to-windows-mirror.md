---
type: process
status: verified
description: A file save in WSL is copied to the Windows mirror during pnpm dev:windows and rebuilt there
consumes: [../objects/platform/windows-mirror.md]
produces: []
cites: [apps/desktop/scripts/windows.mjs, package.json, apps/desktop/package.json]
stamp: 19e09b2be7f1
---

# platform-save-to-windows-mirror

A save in the WSL repo is copied one file at a time into the Windows build folder, where `tauri dev` picks it up.

## Input → Movement → Output

The input is a saved file under the repo, while `dev:windows` runs. The script's watcher sees the change and copies only that file, skipping git-ignored paths. The output is the same file in the mirror, where the Windows `pnpm dev:desktop` (Tauri dev, HMR, Rust rebuild) reloads it.

## Why this shape

A full `rsync` on every save is too slow for the watch loop, so the script does one full sync at start and single-file copies after. The copy is one-way: nothing flows back from the mirror.

## Steps

1. `package.json:10`: `pnpm dev:windows` runs `windows.mjs dev`.
2. `apps/desktop/scripts/windows.mjs:22`: one full `rsync` (`syncAll`, `:8-11`) at start.
3. `apps/desktop/scripts/windows.mjs:24-29`: watch every directory that holds a tracked or untracked file.
4. On a change, `syncFile` (`:13-20`) skips it if `git check-ignore` matches (`:14`). A deleted file is removed in the mirror (`:16`); a new directory triggers a full sync (`:17`); otherwise `copyFileSync` (`:18-19`).
5. `apps/desktop/scripts/windows.mjs:31`: starts `cmd.exe` to run `pnpm install --frozen-lockfile && pnpm dev:desktop` in the mirror.
6. `apps/desktop/package.json:7`: the desktop `dev` script runs `fetch-pawnio`, builds the sensor binary and runs `tauri dev`, which hot-reloads the frontend and rebuilds Rust on change.

## If you change this

- **Hits:** `windows.mjs` watch and copy logic; `package.json` script lines; the root `AGENTS.md` Commands section.
- **Does not hit:** the repo files themselves; the Tauri window config.

## See

- Objects: [windows-mirror](../objects/platform/windows-mirror.md)
- Source: `apps/desktop/scripts/windows.mjs`
