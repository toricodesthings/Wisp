---
type: object
cluster: platform
universe: live # live | leftover | ghost
status: verified
description: apps/landing: the Wisp website, a Svelte 5 Vite app currently an empty shell
cites: [apps/landing/package.json, apps/landing/vite.config.js, apps/landing/index.html, apps/landing/src/main.ts, apps/landing/src/App.svelte, package.json, turbo.json]
stamp: 1c380623a940
---

# Landing site

`apps/landing` is the marketing site: a separate Svelte 5 + Vite app with its own dev server on port 8790. Today it is a shell: the page renders an empty `<main>`.

## Why this shape

It is a sibling app in the same workspace, so it reuses the same Svelte, Tailwind and Vite versions as the desktop app but does not share its UI code or its build defines.

## Shape

- Scripts: `dev`, `build`, `preview`, `typecheck` (`apps/landing/package.json`, `scripts` block).
- Dev server: `apps/landing/vite.config.js:7` sets port 8790 with `strictPort`. Plugins are Tailwind and Svelte (`:6`).
- Page: `apps/landing/index.html:6` titles it `Wisp`. `apps/landing/src/main.ts:5` mounts `App.svelte`. `apps/landing/src/App.svelte:1` is `<main></main>`.
- Root wiring: `package.json:12` (`dev:landing`), `:15` (`build:landing`). Turbo's `build` and `typecheck` tasks include it (`turbo.json`).
- The landing config defines no `__WISP_VERSION__` or `__WISP_PREVIEW__`, so the version gate and the preview flag do not apply here (see [version-changelog-gate](version-changelog-gate.md)).

## Connected to

- **owns:** none
- **owned-by:** none
- **joins:** none at runtime. It shares only the root build and typecheck tasks.
- **looks-like-but-is-not:** `apps/desktop` preview (`pnpm dev:preview`). That is the Wisp UI in a browser; the landing is a separate app on a different port.

## If you change this

- **Hits:** `apps/landing/` files; root `package.json` scripts if you rename them.
- **Does not hit:** the desktop UI, or the version gate. The Wisp UI lint rules apply to `apps/*/src/**` (`.oxlintrc.json:32`), which the landing also matches; check that before adding landing source.
- **Note:** `AGENTS.md` says the website has no extra rules (root `AGENTS.md`, Where to go table).

## See

- Source: `apps/landing/`
- Rules: `AGENTS.md` (Where to go)
