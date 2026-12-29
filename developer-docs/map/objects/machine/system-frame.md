---
type: object
cluster: machine
universe: live
status: verified
description: The System frame payload: Rust structs serialized camelCase, mirrored by TS Wire and SystemFrame
cites: [apps/desktop/src-tauri/src/system.rs, apps/desktop/src-tauri/src/network.rs, apps/desktop/src/lib/modules/system.ts, apps/desktop/src/lib/modules/system.svelte.ts, apps/desktop/src/lib/modules/systemFixtures.ts, apps/desktop/src/lib/ui/system/Connection.svelte]
stamp: b03af60e504b
---

# System frame

The JSON-shaped object the sampler sends over a Tauri Channel once a second. The Rust side is `SystemFrame` (`apps/desktop/src-tauri/src/system.rs:63`); the UI side is `Wire` (what arrives) and `SystemFrame` (what pages read after the store adds history).

## Why this shape

Rust owns the raw values; TypeScript adds only derived fields (`peak`, rated `tmax`, the last speed result) in the store, so the wire stays small and the history lives in the UI.

## Shape

- Rust: `Cpu` (`apps/desktop/src-tauri/src/system.rs:17-27`), `Gpu` with `vram: [f64; 2]` (`apps/desktop/src-tauri/src/system.rs:29-40`), `Memory` (`apps/desktop/src-tauri/src/system.rs:42-51`), `Drive` with `kind: Option<&'static str>` (`apps/desktop/src-tauri/src/system.rs:53-61`), `SystemFrame` with `net: Net` (`apps/desktop/src-tauri/src/system.rs:63-71`). All use `camelCase` (`system.rs:18,30,43,54,64`).
- Rust `Net` and `Reach` (`apps/desktop/src-tauri/src/network.rs:6-27`): `Reach` serializes as `{"ms": n}`, `"reachable"` or `"none"`, which matches TS `Reach` (`apps/desktop/src/lib/modules/system.ts:26`).
- TS `Wire` (`apps/desktop/src/lib/modules/system.ts:41-47`) is the frame without `peak` and `last`. TS `SystemFrame` (`apps/desktop/src/lib/modules/system.ts:48`) is what pages read.
- The store builds `frame` as a `$derived` that adds `peak`, a rated `tmax` (`ratedMax`) and `net.last` (`apps/desktop/src/lib/modules/system.svelte.ts:115-125`).
- TS `Net.signal` is `1|2|3|4|null` (`apps/desktop/src/lib/modules/system.ts:31`), matching `bars_from` (`apps/desktop/src-tauri/src/network.rs:46-48`).
- `Net.band` is a ghost on the live path: Rust declares it (`apps/desktop/src-tauri/src/network.rs:20`) but no code assigns it, so the live value is always `None`. `apps/desktop/src/lib/ui/system/Connection.svelte:13` still reads it; only `modules/systemFixtures.ts` sets it (`"5 GHz"`).

## Connected to

- **owns:** none
- **owned-by:** [system-sampler](system-sampler.md) (builds it), [network-rates](network-rates.md) (the `Net` part)
- **joins:** [system-page](system-page.md) reads it; `modules/systemFixtures.ts` builds the same shape for previews (`apps/desktop/src/lib/modules/systemFixtures.ts:5`)
- **looks-like-but-is-not:** the persisted speed result in settings (`StoredSpeed`, `apps/desktop/src/lib/modules/system.ts:39`), which is not part of the frame

## If you change this

- **Hits:** `system.rs` structs and their `serde` attributes; `modules/system.ts` types; `modules/system.svelte.ts` (`frame`, `series`); `modules/systemFixtures.ts` (typed against `SystemFrame`); every page that reads the field (`pages/System.svelte`, `ui/system/*`).
- **Does not hit:** `platform/system.ts`, which only moves the channel and never reads fields.

## See

- Source: `apps/desktop/src-tauri/src/system.rs`
- Rules: `apps/desktop/src-tauri/AGENTS.md`
