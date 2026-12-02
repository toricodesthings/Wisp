<h1 align="center">Wisp</h1>

<p align="center"><strong>A small light at the top of your screen that knows what's going on.</strong></p>
<p align="center">It shows what matters, then gets out of the way.</p>

<p align="center">
  <a href="./CHANGELOG.md">See what's new</a> ·
  <a href="https://github.com/toricodesthings/Wisp/issues">Report a bug</a>
</p>

<p align="center">
  <a href="./LICENSE"><img src="https://img.shields.io/badge/license-AGPL--3.0--only-8a5262" alt="License: AGPL-3.0-only" /></a>
</p>

Wisp is a tiny glass island that floats at the top of your Windows desktop with a pair of eyes in it. It keeps an eye on what's playing, what the weather's doing, how your markets are feeling and whether your GPU is quietly on fire, so you can glance up, get your answer and go back to what you were doing. The eyes follow your cursor. Yes, that's the main feature. No, we're not sorry.

> [!NOTE]
> Wisp is free, open source, and Windows-only for now (it leans on Windows media controls, Mica and DirectX). The [changelog](./CHANGELOG.md) is the source of truth for what has shipped.

## Find your way

[Meet the island](#meet-the-island) · [What's inside](#whats-inside) · [Use it your way](#use-it-your-way) · [Who it talks to](#who-it-talks-to) · [Run it locally](#run-it-locally) · [How it's built](#how-its-built) · [Contribute](#contribute)

## Meet the island

Wisp has four moods of attention, and it never asks for more than it needs.

| State | What happens | What it asks of you |
| --- | --- | --- |
| **Rest** | Just the pill and the eyes. While music or a timer is running, the pill widens a little to show it. | Nothing. |
| **Glance** | One meaningful moment (a timer finished, a new track), then it shrinks back by itself. | Nothing. Ignoring it is always correct. |
| **Peek** | Hover over the island for a preview of what's happening now. | A look. Move away and it's gone. |
| **Open** | Click it, or hit the hotkey, and the whole app unfolds. | Intent. It stays until you leave. |

> **"Unburdened, and a little bit charmed."**

It never steals focus, never blocks a click meant for the window underneath, and ducks out of the way when a fullscreen game or video starts. It also has no notification centre and no badge counts, because nobody needs a tiny red number telling them they're behind.

## What's inside

| A page for… | What you can do |
| --- | --- |
| **Home** | The calm version of everything: the stuff that matters right now. |
| **Clock** | Clock, timer, stopwatch and a Pomodoro focus chain. Timers adjust right on the big readout. |
| **Music** | What's playing from Windows media controls or Spotify, with synced lyrics, a live waveform and an output picker. |
| **Weather** | Forecast for where you are (or anywhere you search). |
| **Finance** | Stocks, crypto and market mood with live charts and headlines. |
| **System** | CPU, GPU, memory, drives, network and a built-in speed test, plus an optional CPU temperature reading. |
| **Settings** | Everything personal: glass, tint, size, pages and their order, glances, the eyes, motion and hotkeys. |

Every page shows a soft outline of itself while it loads, so nothing jumps around, and every integration says whether it's live, stale or offline, once, right next to its content. Old data never pretends to be fresh.

### Meet the eyes

The wisp's eyes follow your cursor, blink, get sleepy late at night and perk up when music starts. They never look disappointed in you. They react to the world, not to how your day is going. If that's too much, tracking and expressions can be calmed or turned off.

## Use it your way

- **Make it your light.** Wisp has no brand colour of its own. It's clear glass that picks up the wallpaper, the cover of the song that's playing or the hour of day. Tweak size, position, glances, page order and more in Settings; one tap resets it.
- **Quiet on request.** Reduced motion, reduced transparency and light or dark mode are respected. Glances can be turned off per module.
- **Partial setup is fine.** Wisp is useful with nothing connected. No onboarding march, no nagging to link more accounts.
- **Stay in control.** No telemetry without consent, tokens live in the Windows Credential Manager (never in plain files or logs), and each permission is asked for only when you first use the feature behind it.

<details>
<summary><strong>About that CPU temperature thing</strong></summary>

Windows doesn't hand out CPU temperatures to normal apps. If you press **Allow** on the System page, Wisp installs a small signed sensor service (using the [PawnIO](https://pawnio.eu/) driver) that reads temperatures and nothing else. Only that service talks to the driver, Wisp only asks it a single question over a local pipe, and you can remove it from Settings whenever you like. Decline and everything else keeps working.

</details>

## Who it talks to

Wisp only reaches out to what a feature needs, when it needs it. Data from one service is never sent to another without you doing something. Here's the full guest list:

| Service | Used for |
| --- | --- |
| [Open-Meteo](https://open-meteo.com/) (forecast and geocoding) | Weather and place search |
| [Spotify Web API](https://developer.spotify.com/documentation/web-api) | Spotify sign-in (PKCE, loopback) and playback info. Tokens stay in Credential Manager and never reach the UI. |
| [LRCLIB](https://lrclib.net/) | Synced lyrics (tried first) |
| [NetEase Cloud Music](https://music.163.com/) | Lyrics fallback |
| [Yahoo Finance](https://finance.yahoo.com/) (REST, WebSocket and RSS feeds) | Quotes, charts, live prices and news |
| [Coinbase Advanced Trade](https://docs.cdp.coinbase.com/advanced-trade/docs/ws-overview) (WebSocket) | Live crypto prices |
| [Kraken](https://docs.kraken.com/api/) (WebSocket) | Live crypto prices |
| [CoinPaprika](https://api.coinpaprika.com/) | Crypto market dominance |
| [Alternative.me](https://alternative.me/crypto/fear-and-greed-index/) | Fear & Greed index |
| [CoinDesk](https://www.coindesk.com/), [Cointelegraph](https://cointelegraph.com/), [CNBC](https://www.cnbc.com/) | Headlines over RSS |
| [Cloudflare Speed Test](https://speed.cloudflare.com/) | The built-in speed test |

Music from Windows media controls, your audio devices, your system stats and your location (when you pick Windows location) are all read on your machine through Windows itself.

## Run it locally

**Requirements:** Node.js with Corepack/pnpm, a recent Rust toolchain, and Windows for the real thing. Developing from WSL works too: `pnpm dev:windows` mirrors the repo to a Windows folder and runs the actual island there with hot reload.

```sh
pnpm install

pnpm dev:preview   # the UI in a browser at 127.0.0.1:1420, no Windows needed
pnpm dev:windows   # the real island on Windows (from WSL)
pnpm dev:desktop   # tauri dev on the current OS
```

Before you open a pull request:

```sh
pnpm typecheck
pnpm lint
pnpm lint:rust
pnpm test
```

## How it's built

Wisp is a monorepo with a Rust heart and a Svelte face.

| Part | What it is |
| --- | --- |
| `apps/desktop` | The island itself. [Tauri v2](https://tauri.app/) with Rust in `src-tauri/` and [Svelte 5](https://svelte.dev/) + [Tailwind v4](https://tailwindcss.com/) in `src/`. |
| `apps/landing` | The website, also Svelte 5. |

The look comes from [Tori Design](https://github.com/toricodesthings), set in Outfit and Sora, and Wisp is a sibling to [Cadence](https://github.com/toricodesthings/Cadence), so if the two feel related, that's on purpose.

## Contribute

Issues and pull requests are welcome. [Open an issue](https://github.com/toricodesthings/Wisp/issues) to talk through a bug or an idea first. If your change is something a person can see, add one plain-language line under `Unreleased` in the [changelog](./CHANGELOG.md). And one gentle test for any idea: if Windows already does it as well as Wisp would, Wisp probably shouldn't.

Wisp is licensed under [AGPL-3.0-only](./LICENSE). The code license does not grant rights to the Wisp name or logo. Third-party components are credited in [THIRD_PARTY_NOTICES.md](./THIRD_PARTY_NOTICES.md).

<p align="center"><em>A small light, keeping the world in view so you don't have to.</em></p>
