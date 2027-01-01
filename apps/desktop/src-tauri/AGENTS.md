# src-tauri — the Rust side of the island

Owns the native window, tray, global hotkey, OS integrations, local storage and network/WebSocket fetches, with one test file per module in `tests/`. Never owns UI layout or styling (`apps/desktop/src/` does).

## Window and controls

- `src/island.rs`: keeps the window top-centre, topmost, non-activating, focus-managed, and hidden during fullscreen
  - While Open, `watch_outside` emits `outside`, `watch_typing` emits `desktop-typing` (without reading or storing keys), and `feed_cursor` streams pointer coordinates over `subscribe_cursor` (pausing when hidden, display-off, or non-tracking, and slowing when idle).
- `src/controls.rs`: owns the tray, global hotkey (`HOTKEY`), and `autostart`/`quit`; hotkey and tray emit `toggle` with `{ keyboard: true }` for `onToggle`.
- `src/power.rs`: the webview's memory tiers. In use, Rest (working set trimmed once settled) and Suspended (hidden behind fullscreen or display off, with no timer counting). Every change that shows Wisp calls `power::update` before it emits or shows anything. Every webview on the profile passes `BROWSER_ARGS`.

## Twins in `../src/lib/`

Change both sides: `logging.rs` redaction lists and `logCore.ts`; `notes.rs` `plain` and `modules/noteText.ts` `toPlain`; `media.rs` `track_hash` and `modules/media.ts` `trackHash`; `waveform.rs` `BUCKETS` and `modules/silkWave.ts` `WAVE_BUCKETS`; `system.rs` power mode ids and `modules/system.ts` `POWER_MODES`.

## Memory bench

`scripts/memory.mjs` measures a Windows release build's process tree across Rest, Open, soak and suspended.

Build with `TAURI_CONFIG='{"identifier":"com.wisp.membench"}'` and `--release --features tauri/custom-protocol --bin wisp`, (runs beside installed Wisp), then `node memory.mjs <wisp.exe> --out result.json` with Windows Node from a Windows folder. Alternate compared builds.

## Module boundaries

- `src/http.rs`: shared lazy `reqwest` pool (gzip + brotli) and `Singleflight` request deduplication; Yahoo Finance keeps a separate client in `FinanceState` (`src/finance.rs`).
- `src/logging.rs`: `tracing` + `WispLayer` with panic hook, secret redaction, dev-only ring buffer (`log:entry` stream), and `release_max_level_warn` in release builds.
- `src/backdrop.rs`: Windows Composition backdrop blur, wallpaper-sampled Mica fallback, and `UISettings` transparency watcher.
- `src/oauth.rs`: the sign-in pieces `spotify.rs` and `mistwood.rs` share: PKCE, loopback callback and its page, Credential Manager.
- `src/spotify.rs`: Spotify sign-in and Web API; tokens never reach the UI.
- `src/mistwood.rs`: Mistwood account sign-in and profile. Refreshes hold the session lock, because a refresh token used twice signs the person out.
- `src/lyrics.rs`: LRCLIB then NetEase fallback, one lookup per track at a time, debounced disk cache.
- `src/system.rs`, `src/network.rs`, `src/speedtest.rs`: `system.rs` runs one 1 s sampler thread (Windows code in `src/system/win.rs`) only while subscribed; `network.rs` runs pings and Wi-Fi lookups only while `watch_network_detail` is on; `speedtest.rs` polls cancel flags every 100 ms.
- `src/notes.rs`: stores files in `app_data_dir()/notes` with id validation, atomic writes, and off-thread I/O and search.
- `src/update.rs`: `update_check`, then `update_download` and `update_apply` (split so the UI holds the restart), against the GitHub release manifest; updater artifacts are built only with `tauri.release.conf.json`, so local builds need no signing key.
- `src/notices.rs`: Windows notifications (pure rules; Windows code in `src/notices/`). Only while watching: one thread moves the banner off-screen and rereads it every 100 ms while it is up; another reads the list, because a full read takes seconds. Never block the banner thread on the list. Notification text is never logged or stored.
- `src/export.rs`: opens save dialogs from Rust only; renders PDF via script-free off-screen WebView2 `PrintToPdf`.
- `src/sensors.rs` (shared with `src/bin/wisp-sensors.rs`) + `src/sensor_app.rs` (app side): only the LocalSystem `WispSensors` service (installed in `%ProgramFiles%\Wisp Sensors`) opens PawnIO and serves CPU temperature over `\\.\pipe\wisp-sensors`. Wisp elevates `wisp-sensors.exe install|uninstall` and reinstalls once when service `build` differs from `sensors::BUILD`.
