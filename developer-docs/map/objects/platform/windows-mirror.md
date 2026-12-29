---
type: object
cluster: platform
universe: live # live | leftover | ghost
status: verified
description: scripts/windows.mirror: rsync the repo to the Windows build dir; dev mode copies each save and runs tauri dev
cites: [apps/desktop/scripts/windows.mjs, package.json]
stamp: e269e11f228c
---

# Windows mirror

`windows.mjs` copies the WSL repo to a Windows folder (default `/mnt/c/dev/Wisp`, override `WISP_WINDOWS_DIR`). `sync:windows` does one full copy. `dev:windows` also watches for saves, copies each changed file, and starts `pnpm dev:desktop` on the Windows side so Topmost, focus, transparency and DPI behave as on a real machine.

## Why this shape

The island's window behaviour cannot be checked from WSL, so the real app runs in Windows. Copying the whole repo is slow, so the script does one `rsync` at start and single-file copies after that. The mirror is a build target only; editing it is never valid.

## Shape

- Paths: repo root from `git rev-parse` (`apps/desktop/scripts/windows.mjs:5`); mirror path (`:6`).
- `syncAll` (`:8-11`): `rsync -rlt --delete` with `.gitignore` as a filter and `.git` excluded. `--delete` removes anything in the mirror that is not in the repo.
- `syncFile` (`:13-20`): skips git-ignored files (`:14`); removes the mirror copy if the source is gone (`:16`); a directory triggers a full `syncAll` (`:17`); otherwise copies one file (`:18-19`).
- Start: `syncAll()` runs at `:22` in both modes.
- Dev mode (`:24-34`): lists tracked and untracked files (`:25`), watches each directory (`:27-29`), then starts `cmd.exe` with `pnpm install --frozen-lockfile && pnpm dev:desktop` in the mirror (`:31`). Exit code is passed on (`:34`).
- Known limit, commented at `:26`: folders created after start are not watched; restart `dev:windows`.
- Root scripts: `dev:windows` (`package.json:10`) and `sync:windows` (`:11`), both call `apps/desktop/scripts/windows.mjs`.

## Connected to

- **owns:** none
- **owned-by:** none
- **joins:** [browser-preview](browser-preview.md) is the other way to see the UI, without Windows; the Tauri dev run is what `pnpm dev:desktop` does in the mirror.
- **looks-like-but-is-not:** `fetch-pawnio.mjs`, which the desktop `dev` script runs on the Windows side. It downloads files into the mirror; the mirror script does not do that.

## If you change this

- **Hits:** `scripts/windows.mjs`; the two root scripts in `package.json`; the root `AGENTS.md` Commands section if the command changes.
- **Does not hit:** the Tauri window config. Window behaviour is not affected by how files are copied.
- **Risk:** `--delete` wipes anything in the mirror that is not in the repo. Never put work in the mirror.

## See

- Source: `apps/desktop/scripts/windows.mjs`
- Rules: `AGENTS.md` (Commands)
