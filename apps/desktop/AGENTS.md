# apps/desktop — the island

Owns the island window UI, pages, modules, mascot rig and primitives, with tests mirroring `src/` under `tests/`. Never owns native OS, window or network code (`src-tauri/` does), so the UI stays testable in a plain browser, or marketing copy (`apps/landing/` does).

## Where to go

- `src-tauri/AGENTS.md`: Rust backend (window, tray, hotkey, OS integrations, sensors, fetches).
- `src/lib/mascot/AGENTS.md`: mascot eyes rig and resting-face overrides.

## Window and island

- Never define, size, or place the window in `src-tauri/tauri.conf.json`; `src-tauri/src/island.rs` owns it, and `src/lib/platform/` wraps Tauri IPC (`fitWindow` calls `fit`).
- Tokens and shared surface utilities (`glass`, `float`, `orb`, `row`, `toggle`, `caption`, `atmos`, `well`, `scroll-thin`, `bead`, `cover-glow`, `sys-split`) live in `src/app.css`.
- `src/lib/island/notch.ts` owns state dimensions, `src/lib/island/Wings.svelte` lays out both sides of Rest and Peek at equal width around the eyes and reports the width it needs, and `src/lib/island/state.ts` owns transitions (`tests/unit/lib/island/notch.test.ts` guards mascot fit).
- `--ease-unfold` and `--ease-fold` in `src/app.css` intentionally exceed Tori's 0.15 bounce cap (`tests/unit/app.test.ts` bounds them); the window holds the larger size until the glass settles.
- Corners use `--r-tile`, `--r-row`, `--r-group` and `--r-card`, and the island's own come from `RADIUS` in `src/lib/island/notch.ts`; keep the squircle `corner-shape`.
- Reduced motion and Calm drop movement but keep fades and colour: `transition: var(--still)` in CSS, `still()` in script. `src/lib/ui/motion.ts` also holds `fold` (float exit) and `flip` (reorder slide).

## Pages and modules

- Register each page in `LOADERS` inside `src/lib/island/Island.svelte` so it stays a lazy chunk; `Tabs` hover preloads pages via `src/lib/island/warm.ts` (`tests/e2e/dev-bundle.test.ts` verifies chunking).
- Settings' Mascot row swaps in Customize (`settings.face` and eye tint).
- `src/lib/modules/` pairs pure logic (`*.ts`, unit-tested) with its reactive store (`*.svelte.ts`).
- Load preview fixtures (`src/lib/modules/systemFixtures.ts`, `src/lib/modules/financeFixtures.ts`, `src/lib/modules/notesFixtures.ts`, `src/lib/modules/noticesFixtures.ts`) only behind `__WISP_PREVIEW__`, and import `src/lib/dev/` only behind `import.meta.env.DEV` so production builds exclude both.
- Log through `src/lib/log.ts` (`ext`, `warn`, `error`); Oxlint blocks `console.*` elsewhere.
- Notes runs TipTap in `src/lib/ui/notes/` with pure serializer `src/lib/modules/noteText.ts` and write-through `src/lib/modules/saver.ts`.

## UI primitives and components

- Primitives in `src/lib/ui/primitives/`: `Button`, `Segmented`, `Slider`, `Skeleton`, `Mark`, `Plate`, `Glide`, `HoverPlate`, `HitArea`, `TextButton`, `Pressable` and `TextField` (unstyled; style them with `:global(.pressable.<name>)` / `:global(.text-field.<name>)`), `Search`, `VolumeSlider`, `arrows.ts`, and `reorder.ts`.
- Shared components in `src/lib/ui/`: `Tabs` (page shelf with `Menu` overflow, not `Segmented`), `Menu`, `OutputPicker` (the only audio output menu) with its `OutputTrigger` button, `WeatherOffer` (the only weather prompt), `Group`, `PrefRow`, `ProfilePicture`, `AppIcon` (a notification's app), `ScrollThumb`, and `MuteButton`.
- Use `row` or `HoverPlate` for hover plates, `float` for floating surfaces, and `Skeleton` (via `pending` on `Widget`, `Anchor`, and `HomeAlcove`) for loading states.
- Keep one control size and icon treatment per layout across all pages.
- Put component styling in scoped `<style>`; use Tailwind classes only for layout (`min-w-0`, `truncate`, flex, gap, margin).

## Svelte

- Avoid `$effect`; use `$derived`, event handlers, `{#key}`, attachments, or actions. Only use `$effect` for external subscriptions or imperative third-party APIs.
