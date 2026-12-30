---
type: object
cluster: ui
universe: live # live | leftover | ghost
status: verified
description: Menu, the shared dropdown that fits its clipping ancestor and scrolls its list (fitMenu is its pure math)
cites: [apps/desktop/src/lib/ui/Menu.svelte, apps/desktop/src/lib/ui/menuFit.ts, apps/desktop/tests/unit/lib/ui/menuFit.test.ts, apps/desktop/src/lib/ui/Tabs.svelte, apps/desktop/src/lib/pages/Settings.svelte, apps/desktop/src/lib/ui/OutputPicker.svelte, apps/desktop/src/lib/ui/system/PowerMode.svelte, apps/desktop/src/app.css]
stamp: def2742a44f0
---

# Menu

`ui/Menu.svelte` is the one dropdown: a `role="menu"` float that picks the roomier side, caps its height to the nearest clipping ancestor and dismisses on outside pointer or Escape. The pure geometry is `ui/menuFit.ts` (`fitMenu`).

## Why this shape

A menu opened near an edge of a clipped island must not spill out of it. Fitting is computed once on open, so the menu never reflows while the pointer moves. Feature code uses `Menu` rather than its own dropdown, which keeps keyboard and dismissal behaviour identical.

## Shape

- `MenuItem` type: `id`, `label`, `detail`, `icon`, `trailingIcon`, `kbd`, `ext`, `section`, `divider`, `danger`, `keepOpen`. `apps/desktop/src/lib/ui/Menu.svelte:9-21`.
- Props: `items`, `current`, `onpick`, `onclose`, `align`, `readonly`, `note`, `width`, `header`, `item` snippet, `trigger`, `below`. `apps/desktop/src/lib/ui/Menu.svelte:22-35` (destructure `:36-49`).
- Close is animated by `out:fold|global`: a 140 ms fade and shrink that starts from the current look; only the fade runs when calm. `apps/desktop/src/lib/ui/motion.ts:9-19`, `:120`.
- `fit` walks up to the first ancestor with overflow not `visible`, calls `fitMenu` and sets `data-side`, `--menu-max`, `--menu-shift`. `apps/desktop/src/lib/ui/Menu.svelte:51-73`.
- `fitMenu` picks a side (`apps/desktop/src/lib/ui/menuFit.ts:19-20`), a `maxHeight` (`:21`) and a horizontal `shift` to stay inside the clip (`:23-33`). Tests in `tests/unit/lib/ui/menuFit.test.ts`.
- `dismiss` listens for outside pointerdown and Escape, and handles arrow, Home and End across `[role="menuitemradio"]`. `apps/desktop/src/lib/ui/Menu.svelte:75-110`.

## Connected to

- **owns:** fitting, dismissal, roving focus inside the list.
- **owned-by:** none; used directly.
- **joins:** [tabs](tabs.md) (the `more` drawer, `apps/desktop/src/lib/ui/Tabs.svelte:128-136`); `pages/Settings.svelte` (currency `:556`, another `:463`); `apps/desktop/src/lib/ui/OutputPicker.svelte:14`; `ui/notes/*` menus; `pages/Clock.svelte` and `pages/Music.svelte`; `apps/desktop/src/lib/ui/system/PowerMode.svelte:27`.
- **looks-like-but-is-not:** [segmented](segmented.md) (a visible choice, not a popup), and the `float` utility in `app.css`, which Menu uses for its surface and which is not a component.

## If you change this

- **Hits:** all 12 `<Menu>` call sites; `tests/unit/lib/ui/menuFit.test.ts`; the `float` surface; the `OutputPicker` (audio output menu, the only one for audio output per `apps/desktop/AGENTS.md`); `trigger` callers that pass an element for outside-click exemption.
- **Does not hit:** `Tabs` drawer logic, which only decides when to open.

## See

- Source: `apps/desktop/src/lib/ui/Menu.svelte`, `apps/desktop/src/lib/ui/menuFit.ts`
- Rules: `apps/desktop/AGENTS.md` (UI pieces section)
