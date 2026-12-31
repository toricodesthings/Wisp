<p align="center">
  <picture>
    <source media="(prefers-color-scheme: light)" srcset="./apps/landing/public/wisp-logo-light.svg" />
    <img src="./apps/landing/public/wisp-logo.svg" alt="Wisp logo" width="96" />
  </picture>
</p>

<h1 align="center">Wisp</h1>

<p align="center"><strong>A small light at the top of your screen that knows what's going on.</strong></p>

<p align="center">
  <a href="./CHANGELOG.md">Changelog</a> ·
  <a href="https://github.com/toricodesthings/Wisp/issues">Report a bug</a>
</p>

<p align="center">
  <a href="./LICENSE"><img src="https://img.shields.io/badge/license-AGPL--3.0--only-8a5262" alt="License: AGPL-3.0-only" /></a>
</p>

Wisp is a glass island at the top of your Windows desktop with a pair of expressive eyes. It keeps music, weather, timers, markets, notes, and system stats in view so you can glance up and stay on task. The eyes follow your cursor.

> [!NOTE]
> Wisp is free, open source, and Windows-only for now because it relies on Windows media controls, Mica, and DirectX. Check the [changelog](./CHANGELOG.md) for shipped releases.

## Meet the island

Wisp uses four states of attention and stays out of your way:

| State | What happens | What it asks of you |
| --- | --- | --- |
| **Rest** | Shows the pill and the eyes. Widens slightly when music or a timer is running. | Nothing. |
| **Glance** | Surfaces one event, such as a finished timer or a new track, then shrinks back. | Nothing. Ignoring it is always fine. |
| **Peek** | Hover over the island to preview what is running right now. | A quick look. Move away to dismiss. |
| **Open** | Click the island or press the hotkey to unfold the full app. | Intent. It stays open until you leave. |

Wisp never steals focus, blocks clicks meant for windows underneath, or shows notification badges. When a fullscreen game or video starts, it hides automatically.

### Meet the eyes

The mascot eyes follow your cursor, blink, grow sleepy late at night, and perk up when music starts. They react to what is happening rather than judging how your day is going. You can soften or disable tracking and expressions in **Settings**.

## What's inside

| Page | What you can do |
| --- | --- |
| **Home** | View the calm summary of what matters right now. |
| **Clock** | Use the clock, timer, stopwatch, and Pomodoro focus chain. Adjust timers right on the readout. |
| **Music** | Control Windows media or Spotify playback with synced lyrics, a live waveform, and an output picker. |
| **Weather** | Check the forecast for your location or any city you search. |
| **Finance** | Track stocks, crypto, and market sentiment with live charts and headlines. |
| **Notes** | Write rich-text notes with autosave, search, and export to Markdown, plain text, Word, or PDF. |
| **System** | Monitor CPU, GPU, memory, drives, network, a built-in speed test, and optional CPU temperature. |
| **Settings** | Customize glass, tint, layout, page order, glances, eyes, motion, and hotkeys. |

Pages load with matching skeleton outlines so layouts never jump. Each integration shows its live, stale, or offline status next to its content.

## Use it your way

- **Adaptive glass:** Wisp has no fixed brand color. It tints from your wallpaper, album art, or time of day, and resets in one tap.
- **Quiet defaults:** Wisp respects reduced motion, reduced transparency, and light or dark mode. You can turn off glances per module.
- **No forced setup:** Every page works without connecting accounts or nagging you to link services.
- **Private by default:** Tokens stay in Windows Credential Manager rather than plain files or logs. Wisp asks for each permission only when you first open the feature behind it.

<details>
<summary><strong>About CPU temperature monitoring</strong></summary>

Windows does not expose CPU temperatures to standard desktop apps. When you click **Allow** on the **System** page, Wisp installs a small signed service backed by the [PawnIO](https://pawnio.eu/) driver. Only that service opens the driver, Wisp queries it over a local pipe for temperatures alone, and you can uninstall it anytime from **Settings**. Declining keeps every other feature working.

</details>

## Who it talks to

Wisp connects to a service only when the matching feature needs it, and never shares data across services:

| Service | Used for |
| --- | --- |
| [Open-Meteo](https://open-meteo.com/) | Weather forecasts and city search |
| [Spotify Web API](https://developer.spotify.com/documentation/web-api) | PKCE loopback sign-in and playback info |
| [LRCLIB](https://lrclib.net/) | Primary synced lyrics lookup |
| [NetEase Cloud Music](https://music.163.com/) | Fallback lyrics lookup |
| [Yahoo Finance](https://finance.yahoo.com/) | Quotes, charts, live prices, and news |
| [Coinbase Advanced Trade](https://docs.cdp.coinbase.com/advanced-trade/docs/ws-overview) | Live crypto WebSocket prices |
| [Kraken](https://docs.kraken.com/api/) | Live crypto WebSocket prices and charts |
| [CoinPaprika](https://api.coinpaprika.com/) | Crypto market dominance |
| [Alternative.me](https://alternative.me/crypto/fear-and-greed-index/) | Crypto Fear & Greed index |
| [CoinDesk](https://www.coindesk.com/), [Cointelegraph](https://cointelegraph.com/), [CNBC](https://www.cnbc.com/) | Market headlines over RSS |
| [Cloudflare Speed Test](https://speed.cloudflare.com/) | Built-in network speed test |

Windows media controls, audio devices, system metrics, and Windows location stay local on your machine.

## Run it locally

You need Node.js with Corepack or pnpm, a recent Rust toolchain, and Windows for the native island. From WSL, `pnpm dev:windows` mirrors the repo to a Windows folder and runs the desktop app with hot reload.

Install dependencies and start a dev server:

```sh
pnpm install

pnpm dev:preview   # Runs the UI in a browser at 127.0.0.1:1420 without Windows
pnpm dev:windows   # Mirrors to Windows from WSL and launches the native island
pnpm dev:desktop   # Runs Tauri dev on the current OS
```

Run the checks before opening a pull request:

```sh
pnpm typecheck     # Type-checks TypeScript and Svelte files
pnpm lint          # Runs oxlint, oxfmt check, and jscpd duplicate detection
pnpm lint:rust     # Checks Rust formatting and clippy with warnings denied
pnpm test          # Runs frontend and Rust test suites
```

## How it's built

Wisp is a monorepo with a Rust backend and a Svelte frontend:

| Package | Stack |
| --- | --- |
| `apps/desktop` | [Tauri v2](https://tauri.app/) with Rust in `src-tauri/` and [Svelte 5](https://svelte.dev/) plus [Tailwind v4](https://tailwindcss.com/) in `src/`. |
| `apps/landing` | Static website built with Svelte 5 and Tailwind v4. |

The visual language comes from [Tori Design](https://github.com/toricodesthings), set in Outfit and Sora alongside its sibling app [Cadence](https://github.com/toricodesthings/Cadence).

## Contribute

Open an [issue](https://github.com/toricodesthings/Wisp/issues) to discuss a bug or idea before sending a large pull request. Keep one rule in mind for new ideas: if Windows already handles a task as well, it probably does not belong in Wisp. When your change affects users, add one plain bullet under `Unreleased` in [CHANGELOG.md](./CHANGELOG.md).

Wisp is licensed under [AGPL-3.0-only](./LICENSE). The code license does not grant rights to the Wisp name or logo. Third-party components are listed in [THIRD_PARTY_NOTICES.md](./THIRD_PARTY_NOTICES.md).
