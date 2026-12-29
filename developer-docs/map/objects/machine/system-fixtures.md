---
type: object
cluster: machine
universe: live
status: verified
description: Browser-preview System frames (?scene=) loaded only when there is no Tauri sampler
cites: [apps/desktop/src/lib/modules/systemFixtures.ts, apps/desktop/src/lib/modules/system.svelte.ts, apps/desktop/vite.config.js, apps/desktop/tests/unit/lib/modules/system.test.ts]
stamp: e228a71d1626
---

# System fixtures

Named `SystemFrame` scenes (`calm`, `hot`, `full`, `nosensor`, `busy`, `nointernet`, `ethernet`) that the System page shows in `pnpm dev:preview`, where there is no sampler. `?scene=pending` shows the loading state instead.

## Why this shape

The preview runs in a browser with no Rust side, so it needs frames of the real type. Typing the scenes as `SystemFrame` means a wire-shape change breaks the fixtures at compile time.

## Shape

- `CALM` is the base frame (`apps/desktop/src/lib/modules/systemFixtures.ts:5-36`). `SCENES` derives the others with spreads (`:38-70`, `satisfies Record<string, SystemFrame>` at `:70`). `SceneName` (`:71`).
- The import is gated: `__WISP_PREVIEW__ && !hasSampler()` (`apps/desktop/src/lib/modules/system.svelte.ts:15`). `apps/desktop/vite.config.js:15` sets `__WISP_PREVIEW__` to true unless `TAURI_ENV_PLATFORM` is set, so Tauri builds drop it.
- Scene choice: `?scene=` read in `apps/desktop/src/lib/modules/system.svelte.ts:107-112`; `pending` returns `null` (`:110`).
- Synthetic history for previews: `series()` uses `minute()` when there is no live data (`apps/desktop/src/lib/modules/system.svelte.ts:126-139`).
- Tests import `SCENES.calm` (`apps/desktop/tests/unit/lib/modules/system.test.ts:57`) and use it for pure helpers.

## Connected to

- **owns:** none
- **owned-by:** none
- **joins:** [system-frame](system-frame.md) (typed against it); [system-page](system-page.md) (reads the fixture as its frame)
- **looks-like-but-is-not:** the Finance and Notes fixtures, which follow the same pattern for other pages

## If you change this

- **Hits:** `modules/systemFixtures.ts`; `modules/system.svelte.ts` (`?scene=` handling, the gate); `tests/unit/lib/modules/system.test.ts` if `CALM` values feed assertions.
- **Does not hit:** `system.rs`; any Tauri build (the import is stripped).

## See

- Source: `apps/desktop/src/lib/modules/systemFixtures.ts`
- Rules: `apps/desktop/AGENTS.md`
