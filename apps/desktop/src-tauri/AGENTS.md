# src-tauri — the Rust side of the island

Rust + Tauri v2 backend for Wisp. Owns the native window, tray, global hotkey, OS integrations (backdrop, media, audio, sensors, notes storage, exports), and network/WebSocket fetches; never owns UI layout, styling, or rendering (`apps/desktop/src/` does). Integration tests live in `tests/`; after any change here, `pnpm lint:rust` must pass with no warnings.

## Window and controls

- `src/island.rs` creates the window and keeps it top-centre, topmost, non-activating, focus-managed and hidden during fullscreen. While Open it:
  - watches for clicks outside it (`watch_outside`, emits `outside`)
  - watches desktop keyboard activity outside Wisp (`watch_typing`, emits `desktop-typing` without reading or storing keys)
  - streams the desktop cursor to the eyes (`feed_cursor` over the `subscribe_cursor` Channel; parks unless `follow_cursor` is on, the emotion tracks it, the island is shown and the display is on, and polls slower once the pointer rests)
- `src/controls.rs` owns the tray, the global hotkey (`HOTKEY`), the `autostart`/`quit` commands and autostart; hotkey and tray emit `toggle` with `{ keyboard: true }` for `onToggle`.

## Modules in `src/`

- `http.rs`: the one lazy `reqwest` pool with gzip + brotli, and `Singleflight` that merges concurrent identical requests; Yahoo keeps its own client in `FinanceState`.
- `logging.rs`: `tracing` + `tracing-subscriber` + `WispLayer`, panic hook, secret redaction, dev-only ring buffer & `"log:entry"` stream, `release_max_level_warn` in release.
- `backdrop.rs`: live Windows Composition backdrop blur, wallpaper-sampled Mica fallback and `UISettings` transparency watcher.
- `media.rs`, `audio.rs`, `waveform.rs`.
- `spotify.rs`: PKCE loopback sign-in, Credential Manager token, Web API; tokens never reach the UI.
- `lyrics.rs`: LRCLIB then NetEase, one lookup per track at a time, debounced disk cache.
- `finance.rs`: Yahoo Finance REST/WS, Coinbase & Kraken crypto WS, Kraken OHLC crypto charts with Yahoo fallback, CoinPaprika dominance, Alternative.me FNG, RSS news.
- `location.rs`.
- `system.rs`: one 1 s sampler thread while a System page is subscribed: PDH, DXGI, D3DKMT, optional `nvml.dll`, drives, power mode; Windows code in `system/win.rs`.
- `network.rs`: active interface rates every tick; pings and Wi-Fi lookups only while `watch_network_detail` is on.
- `speedtest.rs`: Cloudflare speed test, streamed upload, one live meter per phase, cancel flag checked every 100 ms.
- `notes.rs`: files in `app_data_dir()/notes`, atomic writes, id-validated, off-thread I/O and search.
- `export.rs`: save dialog from Rust only, DOCX via `docx-rs`, PDF via WebView2 `PrintToPdf` in a script-free off-screen window.
- `sensors.rs` + `bin/wisp-sensors.rs` (CPU temperature):
  - the LocalSystem `WispSensors` service is the only code that opens PawnIO; it runs from an admin-only `%ProgramFiles%\Wisp Sensors` copy, reads temperatures only and answers one byte on `\\.\pipe\wisp-sensors`
  - Wisp only asks the pipe and elevates `wisp-sensors.exe install|uninstall`
  - Wisp reinstalls once when the service's `build` differs from `sensors::BUILD`, the `build.rs` fingerprint of the service sources and PawnIO pins
