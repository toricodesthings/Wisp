---
type: object
cluster: platform
universe: live # live | leftover | ghost
status: verified
description: The UI in a plain browser (dev:preview): __WISP_PREVIEW__ gates fixtures out of Tauri builds
cites: [apps/desktop/vite.config.js, apps/desktop/src/main.ts, apps/desktop/src/globals.d.ts, apps/desktop/src/lib/platform/finance.ts, apps/desktop/src/lib/platform/notes.ts, apps/desktop/src/lib/modules/system.svelte.ts, apps/desktop/src/app.css, apps/desktop/tests/e2e/dev-bundle.test.ts, apps/desktop/src/lib/platform/log.ts, apps/desktop/src/lib/platform/backdrop.ts]
stamp: 1495bfc60e1d
---

# Browser preview

`pnpm dev:preview` serves the UI at `127.0.0.1:1420` in a normal browser, with no Tauri. Every platform call checks `isTauri()` and falls back to nothing or to fixtures. One build-time flag, `__WISP_PREVIEW__`, keeps fixture modules in the preview and out of Tauri builds.

## Why this shape

Designers and agents need to see the UI without the desktop shell. Fixtures would be dead weight in the shipped app, so the flag is a compile-time constant that lets the bundler drop their imports when the build runs under Tauri.

## Shape

- Flag: `apps/desktop/vite.config.js:15` sets `__WISP_PREVIEW__` to `!process.env.TAURI_ENV_PLATFORM`. The Tauri CLI sets that variable for `tauri dev` and `tauri build` (comment at `:14`).
- Declared for TypeScript in `apps/desktop/src/globals.d.ts:2`.
- Fixture gates:
  - finance: `apps/desktop/src/lib/platform/finance.ts:203`, `__WISP_PREVIEW__ && !isTauri()` loads `modules/financeFixtures.ts`.
  - system: `apps/desktop/src/lib/modules/system.svelte.ts:15` loads `systemFixtures.ts` when the flag is set and no live sampler is present.
  - notes: `apps/desktop/src/lib/platform/notes.ts:27-37` seeds `localStorage` with `notesFixtures.ts` once, only in preview.
- Page marker: `apps/desktop/src/main.ts:7` sets `data-preview` on `<html>` when not in Tauri. `apps/desktop/src/app.css:269-271` uses it to give the preview body a `--preview-ground` background, and `apps/desktop/src/app.css:328` and `:269-272` apply preview rules to `.glass`.
- Runtime guards: `platform/*.ts` wrappers return `null` or nothing when `isTauri()` is false, for example `apps/desktop/src/lib/platform/log.ts:6` and `apps/desktop/src/lib/platform/backdrop.ts:24`.
- Test: `apps/desktop/tests/e2e/dev-bundle.test.ts:43-70` builds with `TAURI_ENV_PLATFORM=windows` and fails if a fixture string (`RTX 4070 SUPER`, `Lantern Home`, `Treasury yields ease`, `Spot Bitcoin inflows`, `apps/desktop/tests/e2e/dev-bundle.test.ts:62`) appears, or if the entry chunk is 200 kB or larger (`:56`).

## Connected to

- **owns:** the fixture modules it gates (`modules/financeFixtures.ts`, `modules/systemFixtures.ts`, `modules/notesFixtures.ts`), which belong to their feature clusters.
- **owned-by:** none
- **joins:** [version-changelog-gate](version-changelog-gate.md) (the same `vite.config.js` defines `__WISP_VERSION__`); [dev-log-tab](dev-log-tab.md) (DEV-only, separate from the preview flag).
- **looks-like-but-is-not:** `import.meta.env.DEV`. DEV is true for any `vite` run, including Tauri dev. The preview flag depends only on the Tauri env variable.

## If you change this

- **Hits:** `apps/desktop/vite.config.js:15`; `globals.d.ts`; each fixture gate; `tests/e2e/dev-bundle.test.ts` fixture list (update it if a fixture string changes).
- **Does not hit:** `isTauri()` guards in `platform/*.ts`. They are runtime checks and stay as they are.

## See

- Source: `apps/desktop/vite.config.js`, `apps/desktop/src/main.ts`
- Rules: `apps/desktop/AGENTS.md` (Browser-preview fixtures)
