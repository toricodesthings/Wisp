---
type: object
cluster: platform
universe: live # live | leftover | ghost
status: verified
description: pnpm lint gates: oxlint with Wisp UI rules as a jsPlugin, oxfmt check, jscpd zero-clone
cites: [tools/oxlint-wisp.mjs, .oxlintrc.json, .jscpd.json, apps/desktop/tests/e2e/lint-plugin.test.ts, apps/desktop/tests/fixtures/lint-bad.svelte, package.json]
stamp: 11e3e1407d90
---

# Lint gates

`pnpm lint` runs oxlint (with `--deny-warnings`), oxfmt in check mode, and jscpd. The Wisp UI conventions are oxlint rules in `tools/oxlint-wisp.mjs`, loaded as a jsPlugin. They read Svelte markup and `<style>` as well as script.

## Why this shape

Conventions that a reviewer would otherwise repeat (raw colours, focus rings, motion without reduced-motion handling) are checked by machine. Oxlint does not parse Svelte markup, so the plugin re-reads each `.svelte` file and parses it with `svelte/compiler`.

## Shape

- Scripts: `lint` = oxlint `--deny-warnings`, `oxfmt --check`, `jscpd --silent` (`package.json:18`). `lint:rust` runs rustfmt check and clippy `-D warnings` (`:19`).
- Plugin: `tools/oxlint-wisp.mjs` parses with `svelte/compiler` (`:7`, `:15`). It exports 16 rules at `:383-404`, for example `surface-tokens`, `layers`, `motion`, `focus-ring`, `icon-label`, `primitives`, `tests-dir`.
- Registration: `.oxlintrc.json:3-4` (plugins and jsPlugins), top-level rules `:9-29` (`no-explicit-any`, `no-alert`, `no-banner`, `tests-dir`).
- Enabled for `apps/*/src/**` only (`.oxlintrc.json:32-66`): console ban (`:34`), Tauri imports banned outside platform (`:35-49`), and 13 `wisp/*` UI rules (`:50-64`).
- Exceptions: platform and `main.ts` may import Tauri (`:68-72`); `log.ts` may use console (`:74-78`); `ui/primitives/**` is exempt from `primitives` (`:80-84`).
- Ignored: `dist`, fixtures, `src-tauri`, `developer-docs`, `.agents`, `.claude` (`:123-130`).
- jscpd: `threshold: 0` (`.jscpd.json:10`), `minTokens: 35` (`:4`), tests ignored (`:7`). Any clone fails the gate.
- Self-test: `apps/desktop/tests/e2e/lint-plugin.test.ts:14-30` lists the rules it expects to fire, runs oxlint on `fixtures/lint-bad.svelte`, and asserts each one reports (`:47-59`). It also checks motion messages (`:54`).
- Not enabled: `wisp/no-loading-copy` is registered (`tools/oxlint-wisp.mjs:401`) and tested (`apps/desktop/tests/e2e/lint-plugin.test.ts:29`) but is absent from `.oxlintrc.json`. Nothing in `pnpm lint` enforces it.

## Connected to

- **owns:** none
- **owned-by:** none
- **joins:** [version-changelog-gate](version-changelog-gate.md) and others via `pnpm test`; the UI rules govern every feature cluster.
- **looks-like-but-is-not:** `pnpm lint:rust`, which is rustfmt and clippy, not this plugin.

## If you change this

- **Hits:** `tools/oxlint-wisp.mjs` (new rule: add it to the export at `:383-404`); `.oxlintrc.json` (enable it under the `src/**` override); `tests/fixtures/lint-bad.svelte` (add a violating case); `tests/e2e/lint-plugin.test.ts` `RULES` list (add the name).
- **Does not hit:** `src/` components. Adding a rule can make existing code fail `pnpm lint`; fix the code, not the rule, unless the rule is wrong.

## See

- Source: `tools/oxlint-wisp.mjs`, `.oxlintrc.json`, `.jscpd.json`
- Rules: `AGENTS.md` (Gates)
