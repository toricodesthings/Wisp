---
type: object
cluster: music
universe: live
status: verified
description: Windows SMTC reader in media.rs: emits the "media" event and serves media_state, cover and control
cites: [apps/desktop/src-tauri/src/media.rs, apps/desktop/src-tauri/src/lib.rs, apps/desktop/src-tauri/src/waveform.rs, apps/desktop/src-tauri/src/spotify.rs, apps/desktop/src/lib/platform/media.ts, apps/desktop/src/lib/modules/media.ts, apps/desktop/tests/unit/lib/modules/media.test.ts, apps/desktop/src-tauri/tests/waveform.rs]
stamp: 8ac26e188673
---

# SMTC session (now playing)

The Rust reader of Windows System Media Transport Controls, the one "now playing" session Windows exposes, pushed to the UI as the `media` event. Product word: "now playing"; code: `MediaState` (Rust) and `MediaPayload` (TS).

## Why this shape

Windows already owns the list of playing apps. Wisp reads the current session and controls it through the OS; it keeps no player of its own. A background thread re-emits on every session, property, playback or timeline change, so the UI never polls for track state.

## Shape

- `MediaState`, camelCase payload: `apps/desktop/src-tauri/src/media.rs:5-20`. `MediaStore` holds the last state and cover bytes: `apps/desktop/src-tauri/src/media.rs:22-26`, managed in `apps/desktop/src-tauri/src/lib.rs:134`.
- Event: `app.emit("media", ...)` in `emit_current`: `apps/desktop/src-tauri/src/media.rs:255`. Cleared with `None` in `clear_media`: `apps/desktop/src-tauri/src/media.rs:136-148`.
- Session swap: `wire_session` removes old tokens and subscribes new ones: `apps/desktop/src-tauri/src/media.rs:258-302`. `init` requests the manager on a thread and watches `CurrentSessionChanged`: `apps/desktop/src-tauri/src/media.rs:304-323`.
- Timeline: while playing, position advances by the drift since `LastUpdatedTime`, capped at the duration: `apps/desktop/src-tauri/src/media.rs:190-202`.
- Cover: thumbnail read, capped at 4 MiB: `apps/desktop/src-tauri/src/media.rs:115-134`. Served as raw bytes by `media_cover`: `apps/desktop/src-tauri/src/media.rs:85-89`.
- Source label: `friendly_source` maps app ids to names: `apps/desktop/src-tauri/src/media.rs:35-54`.
- Track identity: `track_hash` (FNV-1a, 53-bit mask) over trimmed, lowercased title and artist plus whole seconds: `apps/desktop/src-tauri/src/media.rs:56-78`. Mirrored in `apps/desktop/src/lib/modules/media.ts:44-63`.
- Commands: `media_state` `apps/desktop/src-tauri/src/media.rs:80-83`, `media_control` `apps/desktop/src-tauri/src/media.rs:386-391`, `media_seek` `apps/desktop/src-tauri/src/media.rs:393-398`.
- Hand-off to waveform: every emit calls `crate::waveform::notify_media` with a `MediaHint`: `apps/desktop/src-tauri/src/media.rs:227-235`. Clearing sends an empty hint: `apps/desktop/src-tauri/src/media.rs:146`.
- Non-Windows stub emits `None` and no-ops control: `apps/desktop/src-tauri/src/media.rs:364-380`.

## Connected to

- **owns:** none
- **owned-by:** none (`media` is a module of the Rust backend)
- **joins:** [media-store](media-store.md) over the `media` event and `media_*` commands (`apps/desktop/src/lib/platform/media.ts:24-55`); [visualizer-frames](visualizer-frames.md) and [waveform-envelope](waveform-envelope.md) via `notify_media`; [playback-merge](playback-merge.md) consumes the payload.
- **looks-like-but-is-not:** [playback-merge](playback-merge.md). SMTC alone is not the merged view; Spotify data is joined there, not here.

## If you change this

- **Hits:** `MediaState` fields in `apps/desktop/src-tauri/src/media.rs:5-20` and `MediaPayload` in `apps/desktop/src/lib/platform/media.ts:7-20`; the `MediaHint` built at `apps/desktop/src-tauri/src/media.rs:227-235`; `track_hash` on both sides (`apps/desktop/src-tauri/src/media.rs:56`, `apps/desktop/src/lib/modules/media.ts:44`) and `apps/desktop/tests/unit/lib/modules/media.test.ts:41` and `apps/desktop/src-tauri/tests/waveform.rs:234`; cards [media-store](media-store.md), [playback-merge](playback-merge.md), [visualizer-frames](visualizer-frames.md).
- **Does not hit:** the Spotify snapshot (`SpotifyPlayerSnapshot` in `apps/desktop/src-tauri/src/spotify.rs:276-291`). Changing it does not touch the `media` event.

## See

- Source: `apps/desktop/src-tauri/src/media.rs`
- Rules: `apps/desktop/src-tauri/AGENTS.md`
