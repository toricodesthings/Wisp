# apps/desktop — the island

Tauri v2 desktop companion: Svelte 5 + Tailwind v4 UI in `src/`. Owns the island window UI, pages, modules, mascot rig, and primitives; never owns native OS/window/network code (`src-tauri/` does) or marketing copy (`apps/landing/` does). Tests live in `tests/`.

## Where to go

- `src-tauri/AGENTS.md` — Rust backend (window, tray, hotkey, OS integrations, sensors, fetches).
- `src/lib/mascot/AGENTS.md` — mascot eyes rig and resting-face overrides.

## Window and island

- Never define, size or place the window in `tauri.conf.json` or other code; `src-tauri/src/island.rs` owns it.
- `src/lib/platform/` wraps Tauri for the UI (`fitWindow` sizes the window to an element through the `fit` command).
- Tokens and the `glass` / `float` / `orb` / `row` / `toggle` utilities live in `src/app.css`.
- `src/lib/island/notch.ts` owns the state sizes (`NOTCH`, `LIVE`, `PEEK`, `GLANCE`, `OPEN_WIDTH`, `openWidth` (880 on horizon Notes), `NAV_SLOTS` (6 horizon)); `src/lib/island/state.ts` owns state transitions. `tests/unit/lib/island/notch.test.ts` checks the mascot still fits `NOTCH` at the right detail level (`lodFor`).
- The island morphs with the `--ease-unfold`/`--ease-fold` springs in `src/app.css` (`tests/unit/app.test.ts` bounds their bounce; the island deliberately springs more than Tori's 0.15 cap); its window holds the larger size until the glass has settled.

## Pages

- `src/lib/pages/` holds Home, Clock, Weather, Music, Finance, System, Notes, Settings and Customize, each its own lazy chunk (`LOADERS` in `Island.svelte`; `Tabs` hover calls `preloadPage` through `island/warm.ts`).
- Settings' Mascot row swaps in Customize: eye tint and `settings.face` (see `src/lib/mascot/AGENTS.md`). `ui/Group.svelte` and `PrefRow.svelte` are the shared settings card and row.
- System reads live frames from `system.rs`. CPU temperature comes from the sensor service once the user Allows it in `ui/system/ConsentSheet.svelte`.
- Browser-preview fixtures: `modules/systemFixtures.ts` (`?scene=` picks one), `modules/financeFixtures.ts`, `modules/notesFixtures.ts`. All load through `__WISP_PREVIEW__` so Tauri builds exclude them; `pending` shows the loading twins.
- Notes uses TipTap in `ui/notes/` with pure serializer `modules/noteText.ts` and write-through `modules/saver.ts`.

## Modules, logging, dev

- `src/lib/modules/` holds pure module logic (`*.ts`, tested) beside its reactive store (`*.svelte.ts`).
- `src/lib/log.ts` is the single frontend log factory (`ext`/`warn`/`error` only; Oxlint allows `console.*` only here), backed by pure `src/lib/logCore.ts` (redaction, URL sanitization, ring coalescing).
- `src/lib/dev/` (`DevTab.svelte`, `logStore.svelte.ts`, `bridge.ts`) is dynamically imported behind `import.meta.env.DEV` so Settings → Dev is excluded from production builds.

## UI pieces

- `src/lib/ui/primitives/` holds the barebone controls: `Button` (variant `control`|`lit`|`ghost`, `size` `chip`|`sm`|`md`|`lg` or a diameter, `shape` `pill`|`squircle`, `pressed`), `Segmented` (choices, optional `swatch`/`dot`), `Slider` (range control), and `Skeleton` (loading block, `w`/`h`/`r`).
- Motion & interaction helpers in `src/lib/ui/primitives/`: `Glide`/`Mark` (sliding indicator), `HoverPlate`/`Plate` (hover highlight that slides between siblings), `arrows.ts` (roving arrow-key navigation), and `reorder.ts` (pointer drag-reorder helpers).
- `src/lib/ui/` holds shared components built on them. `Tabs` is the page nav, deliberately not `Segmented`, and overflows into its `more` slot (a `Menu`). `Search` is the only search field.
- Feature code never restyles a primitive's fill or hover, and never hand-builds what a shared piece covers:
  - choices → `Segmented`; buttons, chips and round icon buttons → `Button`; keycaps → `<kbd>` (styled in `app.css`)
  - hover highlights → the `row` utility or `HoverPlate`; floating surfaces (menus, tooltips) → the `float` utility
  - loading → a `Skeleton` twin drawn by the component that draws the data (`pending` on `Widget`/`Anchor`/`HomeAlcove`), never "Loading…" text
  - dropdowns → `Menu` (fits its clipping ancestor, scrolls its list); `OutputPicker` is the only audio output menu
- One control keeps one size and icon treatment on every page of a layout. A missing shared piece gets built in `lib/ui/` before a second copy.
- A component's look goes in its scoped `<style>`; Tailwind classes only place it (`min-w-0`, `truncate`, flex/gap/margin on the scale).

## Svelte

- `$effect` is essentially banned, like React's `useEffect`. Use `$derived`, event handlers, `{#key}`, attachments or actions instead. Allowed only when nothing else works (a browser/Tauri subscription, a third-party imperative API); say why in a one-line comment.
