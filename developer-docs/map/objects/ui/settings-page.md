---
type: object
cluster: ui
universe: live # live | leftover | ghost
status: verified
description: The Settings page: section switcher and General, Wisp, Appearance, Privacy, About (and Dev in DEV builds)
cites: [apps/desktop/src/lib/pages/Settings.svelte, apps/desktop/src/lib/settings.ts, apps/desktop/src/lib/settings.svelte.ts, apps/desktop/src/lib/modules/order.ts, apps/desktop/src/lib/island/modules.ts, apps/desktop/src/lib/island/state.ts, apps/desktop/src/lib/island/notch.ts]
stamp: cb145b6eb550
---

# Settings page

`pages/Settings.svelte` is the preferences screen inside the island. A `Segmented` picks a section, and each section is a stack of [settings card and row](settings-card-and-row.md) groups that write straight into the [settings store](settings-store.md).

## Why this shape

Preferences are written in place (`settings.x = ...`) and persisted by the store, so the page has no save step and no form.

## Shape

- Props: `section`, `onsection`, `ondone`, `onpreview` (a `PreviewKind` sent to the island's mascot), `oncustomize`, `initialSearch`. `apps/desktop/src/lib/pages/Settings.svelte:42-50`.
- `SECTIONS` `:59-66`: General, Wisp, Appearance, Privacy, About, and Dev only under `import.meta.env.DEV` `:65`.
- Section picker: `Segmented` `:299-308`.
- General: Start with Windows (autostart) `:314`; Island group with Hide during fullscreen and Live in the notch `:330-347`; Pages group that reorders with `move` from `modules/order.ts` (buttons `:361-376`) and toggles `pagesOff` `:251-258`, `:369-376`; reset with Undo `:385-396`.
- Wisp: a Customize row `:399-405`; follow, expressions and sleep toggles call `onpreview` `:410-428`; calm `Menu` via `CALM_LABELS` `:270-274`, `:457-471`.
- Appearance: Layout `:480-495` (`settings.layout`), Glass `:497-508`, Clock face and time format `:510-531`, Temperature `:533-542` (only when weather is on), Currency Menu `:545-564`.
- Pages nav: `splitNav(shownModules(...), NAV_SLOTS[layout])` `:237-239`; `pageNote` says "Horizon only", "On the bar", "In More" or "Off" `:241-245`.
- Reset: `triggerReset` calls `resetSettings()` and keeps the undo function `:195-197`; `performUndo` `:203`.
- About holds update check and install plus the `autoUpdate` toggle (`apps/desktop/src/lib/pages/Settings.svelte:716`, `745-746`).

## Connected to

- **owns:** the section list and the row composition.
- **owned-by:** `island/Island.svelte` mounts it as a lazy page.
- **joins:** [settings store](settings-store.md) (every write); [segmented](segmented.md), [menu](menu.md), [button](button.md), [search field](search-field.md) (place search `:638`); the [customize page](customize-page.md) via `oncustomize`; `island/modules.ts` for page labels and icons; `modules/order.ts` for the reorder maths; platform autostart via `platform/window.ts` (`autostart`, `:120`).
- **looks-like-but-is-not:** [customize page](customize-page.md), which edits the mascot's look only; and `island/Island.svelte` warming (`preloadPage("customize")` on settings, see [tab hover preload](../../processes/ui-tab-hover-preload.md)).

## If you change this

- **Hits:** `settings.ts` `Settings` type and `DEFAULTS` for any new key; `SECTIONS` labels and icons (`ui/icons.ts`: `cog`, `eyes`, `sun`, `key`, `info`, `terminal`); `pageNote` strings vs `NAV_SLOTS`; `tests/unit/lib/settings.test.ts` for parse rules; `island/Island.svelte` `preloadPage`; the `CHANGELOG.md` bullet for user-visible setting changes.
- **Does not hit:** the mascot's face (`mascot/face.ts`) and its tint, which the Customize page owns.

## See

- Source: `apps/desktop/src/lib/pages/Settings.svelte`
- Rules: `apps/desktop/AGENTS.md` (Pages section); `MANIFESTO.md` (progressive reveal)
