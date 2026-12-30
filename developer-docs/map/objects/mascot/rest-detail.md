---
type: object
cluster: mascot
universe: ghost # live | leftover | ghost
status: verified
description: lodFor and the Rest level of detail: defined and tested, but the app always draws full detail
cites: [apps/desktop/src/lib/mascot/wisp.ts, apps/desktop/src/lib/mascot/rig.ts, apps/desktop/src/lib/island/Island.svelte, apps/desktop/src/lib/island/notch.ts, apps/desktop/src/lib/pages/Customize.svelte, apps/desktop/tests/unit/lib/island/notch.test.ts, apps/desktop/tests/integration/lib/island/notch.test.ts, developer-docs/design/mascot/final/rig.js]
stamp: f86330467d04
---

# Rest detail (lodFor)

The rig can draw a simplified "Rest" version for tiny eyes (about 16 px), chosen by `lodFor(height)`. Nothing in the app calls `lodFor`: every mount passes `lod="full"`. The card is `ghost` because the switch is named, implemented and tested but not wired.

## Why this shape

Rest is meant for the 12 to 16 px eye at notch size: lashes and sparkles are simplified (rig `rest` branches) so the eye still reads. The threshold is a function of the island height so the switch can follow the size.

## Shape

- `apps/desktop/src/lib/mascot/wisp.ts:34` `lodFor(height)`: `rest` when `height * 24 / 62 ≤ 16`, else `full`.
- `apps/desktop/src/lib/mascot/wisp.ts:36` `restLift(height)`: vertical offset that centres the Rest box; used by `apps/desktop/src/lib/island/Island.svelte:530-534` (`wispY`).
- `apps/desktop/src/lib/mascot/rig.ts:448-472` `render` takes `lod`; the `rest` branches are at `:456` (lash weight), `:461` (brows), `:381-384` (blush), `:398` (pupil ×1.1), `:404` (swirl), `:414-416` (lash), `:425-430` (sparkles) and `:443-444` (ambient).
- `apps/desktop/src/lib/mascot/wisp.ts:75` default `lod: "full"`; `apps/desktop/src/lib/island/Island.svelte:894` and `apps/desktop/src/lib/pages/Customize.svelte:62` pass `"full"`.
- `apps/desktop/tests/unit/lib/island/notch.test.ts:11-18` asserts `lodFor` switches at a 16 px eye and that the notch height stays `full`. `apps/desktop/src/lib/island/notch.ts:4` gives NOTCH height 44, which is `full` by this rule.

## Connected to

- **owns:** none
- **owned-by:** `apps/desktop/src/lib/mascot/wisp.ts`
- **joins:** [rig](rig.md) (`lod` option); `island/notch-sizes` (`NOTCH` height in `apps/desktop/src/lib/island/notch.ts`)
- **looks-like-but-is-not:** `restLift`, which is live and only shares the name "rest".

## If you change this

- **Hits:** `apps/desktop/src/lib/mascot/wisp.ts:34` (and the callers, if wiring it); `apps/desktop/src/lib/island/Island.svelte:876` (the `lod` prop); `apps/desktop/tests/unit/lib/island/notch.test.ts:11-18`; `rig.ts` rest branches; `developer-docs/design/mascot/final/rig.js` rest branches (design first).
- **Does not hit:** `restLift` (a separate offset); the notch sizes in `notch.ts` (they feed `lodFor` only if it is wired).

## See

- Source: `apps/desktop/src/lib/mascot/wisp.ts`
- Rules: `apps/desktop/src/lib/mascot/AGENTS.md`, `apps/desktop/AGENTS.md`
