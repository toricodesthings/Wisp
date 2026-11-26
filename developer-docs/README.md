# Developer docs

Planning and release rules.

- **updates/**: one plan per release, `X.Y.Z.md`, copied from `TEMPLATE.md`. Agents write every plan here, ready to implement.
- **archive/**: shipped plans, frozen.

## Where things stand

- Version: root `package.json`.
- Shipped and next: root `CHANGELOG.md`. `[Unreleased]` is the next release.
- In flight: `updates/`. Empty means nothing big is planned.

## Changelog

When something users would notice lands, add one plain bullet under `## [Unreleased]`:

| Section | For | Next bump |
|---|---|---|
| Added / Removed | a feature appears or goes away | minor |
| Changed | a feature works differently | minor, or patch if small |
| Fixed | bugs, polish, dependency upgrades | patch |

Major = a breaking change. Internal-only work gets no bullet.

## Releasing

1. Put a one-line summary under `## [Unreleased]`. It becomes the release title.
2. Commit and push. The tree must be clean on `main`.
3. Run `pnpm release` (or `minor` / `patch` / `major`). Try it first with `--dry-run`.

It stamps the changelog, bumps the version and syncs it into the desktop app, commits, tags and pushes.

When a plan ships, move it to `archive/X.Y.Z/`.
