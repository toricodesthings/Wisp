---
type: object
cluster: ui
universe: live # live | leftover | ghost
status: verified
description: Group (labelled settings card) and PrefRow (title, subtitle, switch or trailing slot)
cites: [apps/desktop/src/lib/ui/Group.svelte, apps/desktop/src/lib/ui/PrefRow.svelte, apps/desktop/src/lib/pages/Settings.svelte, apps/desktop/src/lib/pages/Customize.svelte, apps/desktop/src/app.css]
stamp: 1cc9acaedcf2
---

# Settings card and row (Group + PrefRow)

`ui/Group.svelte` is a labelled card with an optional note; `ui/PrefRow.svelte` is one row in it with a title, subtitle and a switch. Settings and Customize build every panel from these two.

## Why this shape

Every settings panel reads the same: micro label, rounded card, rows, optional footnote. Keeping the card and row shared means a new preference gets the same spacing and focus treatment without a new style.

## Shape

- `Group` props: `label`, `note`, `children`. `apps/desktop/src/lib/ui/Group.svelte:5`. Markup: `h3.micro` label, `.group-card`, `p.group-note` with an `info` icon. `apps/desktop/src/lib/ui/Group.svelte:9-22`. Card radius `--r-group`, superellipse corners `:35-40`.
- `PrefRow` props: `title`, `subtitle`, `checked`, `ontoggle`, `onclick`, `leading`, `children`. `apps/desktop/src/lib/ui/PrefRow.svelte:5-13`.
- Markup: `.row.pref-row` (or `<button class="row pref-row clickable">` when `onclick` is set) with optional `leading` slot, the text block, `children`, then a `role="switch"` button when `ontoggle` is set. `apps/desktop/src/lib/ui/PrefRow.svelte:17-45`.
- Settings' page-reorder rows, reset row, and Customize row compose `PrefRow` (`apps/desktop/src/lib/pages/Settings.svelte:355-397`).
- Customize wraps its previews in `Group label="Preview"` (`apps/desktop/src/lib/pages/Customize.svelte:55`).

## Connected to

- **owns:** the card and the switch row markup.
- **owned-by:** [settings page](settings-page.md) and [customize page](customize-page.md) build panels from them.
- **joins:** [button](button.md) and [segmented](segmented.md) sit in the trailing slot of rows (Settings `:356`, `:490`); the `toggle` and `pref-row` classes live in `app.css`.
- **looks-like-but-is-not:** [home tiles](home-tiles.md) (a Home glance, not a preference) and `Group` vs `Shelf` (the island frame, owned by `island/`).

## If you change this

- **Hits:** `pages/Settings.svelte` (every `group(...)` and `toggleRow` call), `pages/Customize.svelte`, the `toggle` and `pref-row` utilities in `apps/desktop/src/app.css`, the `.micro` type class.
- **Does not hit:** the `settings` store shape and its parse rules.

## See

- Source: `apps/desktop/src/lib/ui/Group.svelte`, `apps/desktop/src/lib/ui/PrefRow.svelte`
- Rules: `apps/desktop/AGENTS.md` (UI pieces section, Pages)
