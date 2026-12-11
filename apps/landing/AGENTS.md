# apps/landing — marketing website

Svelte 5 + Vite + Tailwind CSS v4 static landing site for Wisp. Owns public marketing copy and visuals in `src/`; never imports from `apps/desktop/`. Tests live in `tests/`, mirroring `src/`.

## Commands

- `pnpm --filter @wisp/landing dev`: local Vite dev server.
- `pnpm --filter @wisp/landing build`: production build to `dist/`.
