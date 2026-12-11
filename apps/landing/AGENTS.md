# apps/landing — marketing website

Svelte 5 + Vite + Tailwind CSS v4 static landing site for Wisp. Owns public marketing copy and visuals in `src/`; never imports from `apps/desktop/`. Static presentation only (no unit tests yet; add non-trivial logic tests under `tests/` mirroring `src/`).

## Commands

- `pnpm --filter @wisp/landing dev`: local Vite dev server.
- `pnpm --filter @wisp/landing build`: production build to `dist/`.
- `pnpm --filter @wisp/landing typecheck`: `svelte-check --tsconfig ./tsconfig.json --fail-on-warnings`.
