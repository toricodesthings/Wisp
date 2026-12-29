---
type: process
status: verified
description: How the browser preview keeps fixtures while Tauri builds leave them out
consumes: [../objects/platform/browser-preview.md, ../objects/platform/version-changelog-gate.md]
produces: [../objects/platform/browser-preview.md]
cites: [apps/desktop/vite.config.js, apps/desktop/src/main.ts, apps/desktop/src/lib/platform/finance.ts, apps/desktop/src/lib/modules/system.svelte.ts, apps/desktop/src/lib/platform/notes.ts, apps/desktop/tests/e2e/dev-bundle.test.ts]
stamp: a4dddd26d8d2
---

# platform-preview-fixtures-excluded

The one `__WISP_PREVIEW__` define decides, at build time, whether fixture modules are reachable from the app.

## Input → Movement → Output

The input is the build's environment: `pnpm dev:preview` sets no `TAURI_ENV_PLATFORM`, while the Tauri CLI sets it for `tauri dev` and `tauri build`. Vite turns that into a constant, the fixture imports sit behind `__WISP_PREVIEW__ && !isTauri()`, and the output is a preview with fixtures and a Tauri bundle without them. A test checks the Tauri output.

## Why this shape

Runtime checks alone would still bundle the fixture data. A build-time constant lets the bundler drop the branch, so the shipped app carries no sample data.

## Steps

1. `apps/desktop/vite.config.js:15`: `__WISP_PREVIEW__` is `!process.env.TAURI_ENV_PLATFORM`. The comment at `:14` names the Tauri CLI as the setter.
2. `apps/desktop/src/main.ts:7`: outside Tauri, `<html>` gets `data-preview`, which styles the preview background (`app.css:265-267`).
3. `apps/desktop/src/lib/platform/finance.ts:203`: `__WISP_PREVIEW__ && !isTauri()` gates the dynamic import of `financeFixtures.ts`. In a Tauri build the first operand is `false`.
4. `apps/desktop/src/lib/modules/system.svelte.ts:15` and `apps/desktop/src/lib/platform/notes.ts:28` apply the same flag to system fixtures and the notes seed.
5. `apps/desktop/tests/e2e/dev-bundle.test.ts:43-70`: builds with `TAURI_ENV_PLATFORM=windows`, requires the page chunks, and fails if a fixture string (`:62`) or a chunk over 200 kB (`:56`) is present.

## If you change this

- **Hits:** `vite.config.js` define; `globals.d.ts` declaration; each gate in step 3 and 4; the fixture string list in `apps/desktop/tests/e2e/dev-bundle.test.ts:62`.
- **Does not hit:** the `isTauri()` runtime guards in `platform/*.ts`. They stay.

## See

- Objects: [browser-preview](../objects/platform/browser-preview.md), [version-changelog-gate](../objects/platform/version-changelog-gate.md) (same define file)
- Source: `apps/desktop/vite.config.js`, `apps/desktop/tests/e2e/dev-bundle.test.ts`
