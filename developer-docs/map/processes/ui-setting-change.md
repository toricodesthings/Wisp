---
type: process
status: verified
description: A control in Settings writes the settings store, which re-renders readers and persists to localStorage
consumes: [../objects/ui/settings-page.md, ../objects/ui/segmented.md, ../objects/ui/settings-card-and-row.md, ../objects/ui/settings-store.md]
produces: [../objects/ui/settings-store.md, ../objects/ui/home-page.md, ../objects/ui/customize-page.md]
cites: [apps/desktop/src/lib/pages/Settings.svelte, apps/desktop/src/lib/settings.ts, apps/desktop/src/lib/settings.svelte.ts, apps/desktop/src/lib/pages/Home.svelte, apps/desktop/src/lib/ui/primitives/Segmented.svelte]
stamp: 4b798ac3ec31
---

# Setting change

A user picks a value in a Settings control, the page assigns it straight onto the reactive `settings` object, and every reader of that field updates while the store saves the whole object.

## Input → Movement → Output

A `Segmented`, `PrefRow` switch or `Menu` item fires a handler that writes one field (`settings.layout = next`). The `$state` proxy notifies the readers of that field (Home, Settings, Customize), and the `$effect` in the store writes `JSON.stringify(settings)` to `localStorage`. The output is a re-rendered island and a stored blob that `parse` will read back with defaults.

## Why this shape

Writing in place means one mutation point per setting and no save button. Persistence hangs off the object, not each setter, so a new field is saved without touching the store's write path. Keeping `parse` tolerant means an old or hand-edited blob can never crash the island.

## Steps

1. The control fires its handler, e.g. the layout `Segmented` `onchange={(next) => (settings.layout = next)}` at `apps/desktop/src/lib/pages/Settings.svelte:487-491`.
2. The `settings` `$state` object updates (`apps/desktop/src/lib/settings.svelte.ts:11`).
3. Readers re-derive: Home reads `settings.layout` at `apps/desktop/src/lib/pages/Home.svelte:41` and switches its branch at `:359`/`:389`.
4. The store's effect serialises the whole object and writes `localStorage` under `wisp.settings` (`apps/desktop/src/lib/settings.svelte.ts:13-19`, key `apps/desktop/src/lib/settings.ts:51`).
5. On next launch `load()` calls `parse`, which keeps valid fields and falls back to `DEFAULTS` per field (`apps/desktop/src/lib/settings.svelte.ts:3-9`, `apps/desktop/src/lib/settings.ts:150-163`).
6. Reset is the only bulk write: `reset()` snapshots the old object and returns an undo closure (`apps/desktop/src/lib/settings.svelte.ts:22-36`); `apps/desktop/src/lib/pages/Settings.svelte:195-203` keeps it for Undo.

## If you change this

- **Hits:** the `Settings` type and `parse` together (`settings.ts`); `tests/unit/lib/settings.test.ts`; the reader pages named in step 3; the reset snapshot if a field must survive reset (`lastSpeedTest` is kept at `apps/desktop/src/lib/settings.svelte.ts:33`).
- **Does not hit:** the `Segmented` and `PrefRow` primitives, which only report the new value.

## See

- Objects: [settings page](../objects/ui/settings-page.md), [settings store](../objects/ui/settings-store.md), [home page](../objects/ui/home-page.md), [customize page](../objects/ui/customize-page.md)
- Source: `apps/desktop/src/lib/settings.svelte.ts`
