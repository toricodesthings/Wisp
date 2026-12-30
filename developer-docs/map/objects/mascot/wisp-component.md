---
type: object
cluster: mascot
universe: live # live | leftover | ghost
status: verified
description: Wisp.svelte, the Svelte wrapper that mounts createWisp and forwards props through attachments
cites: [apps/desktop/src/lib/mascot/Wisp.svelte, apps/desktop/src/lib/mascot/wisp.ts, apps/desktop/src/lib/island/Island.svelte, apps/desktop/src/lib/pages/Customize.svelte]
stamp: 514669056526
---

# Wisp component (Wisp.svelte)

`Wisp.svelte` is the only way the app mounts a wisp. It creates one `createWisp` instance per element and pushes prop changes into it.

## Why this shape

Svelte attachments (not `$effect`) do the mount, option update and emotion push, which fits the repo rule against `$effect`. `$state.snapshot(base)` passes the face as a plain object so the instance sees the value, not a proxy.

## Shape

- `apps/desktop/src/lib/mascot/Wisp.svelte:7-18` props: `emotion`, `mode`, `tint`, `lod`, `follow`, `calm`, `dozed`, `paused`, `base`, `class`.
- `apps/desktop/src/lib/mascot/Wisp.svelte:19-30` defaults: neutral, dark, lantern, full, follow true.
- `apps/desktop/src/lib/mascot/Wisp.svelte:34-44` exported `look`, `blink`, `perk`, forwarded to the instance; parents keep a ref.
- `apps/desktop/src/lib/mascot/Wisp.svelte:46-53` `mount` attachment: `createWisp` under `untrack`, returns `destroy`.
- `apps/desktop/src/lib/mascot/Wisp.svelte:54-56` `update` attachment: calls `set` with the current options.
- `apps/desktop/src/lib/mascot/Wisp.svelte:57-59` `express` attachment: calls `setEmotion(emotion)`.
- `apps/desktop/src/lib/mascot/Wisp.svelte:62` one `div` carrying the three attachments.

## Connected to

- **owns:** [wisp-instance](wisp-instance.md)
- **owned-by:** `apps/desktop/src/lib/island/Island.svelte:891-903` (passes `lod="full"`, `base={settings.face}`, `follow`, `calm`, `dozed`, `paused`); `apps/desktop/src/lib/pages/Customize.svelte:60-65` (preview).
- **joins:** [resting-face](resting-face.md) (through `base`).
- **looks-like-but-is-not:** the Wisp product name; this file is the mascot's Svelte shell only.

## If you change this

- **Hits:** `apps/desktop/src/lib/mascot/Wisp.svelte`; both callers (`apps/desktop/src/lib/island/Island.svelte:891-903`, `apps/desktop/src/lib/pages/Customize.svelte:60-65`); `WispOptions` in `apps/desktop/src/lib/mascot/wisp.ts:7-16` if a new prop is added.
- **Does not hit:** `rig.ts` (no props there); the island's mood ladder (it only decides which `emotion` string is passed).

## See

- Source: `apps/desktop/src/lib/mascot/Wisp.svelte`
- Rules: `apps/desktop/AGENTS.md` (Svelte section), `apps/desktop/src/lib/mascot/AGENTS.md`
