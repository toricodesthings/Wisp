# Effects: world

What a change in the world cluster reaches first. Cards are linked from each row; cross-cluster hits are named in backticks.

| If you change | Open these cards | First-order hits |
| --- | --- | --- |
| Timer or pomodoro storage key or saved shape (`wisp.timer`, `wisp.pomodoro`) | [timer](../objects/world/timer.md), [pomodoro](../objects/world/pomodoro.md) | `timer.ts`, `pomodoro.ts`, both `*.svelte.ts` stores, their tests; existing saved values must still parse |
| `DONE_FRESH_MS` or the done-listener contract | [timer](../objects/world/timer.md), [pomodoro](../objects/world/pomodoro.md), [process: timer done](../processes/world-timer-done-glance.md) | `timer.ts`, `timer.svelte.ts`, `pomodoro.svelte.ts`, `island/Island.svelte` done glance text (`queueOrPlayGlance`) |
| Pomodoro cadence, phase order or `completionEvent` payload | [pomodoro](../objects/world/pomodoro.md) | `pomodoro.ts`, `island/Island.svelte` (`pomodoroGlance`), `island/peek.ts`, `ui/LanternChain.svelte` (`ui/lantern-chain`), `tests/unit/lib/modules/pomodoro.test.ts` |
| Stopwatch saved shape or reset undo | [stopwatch](../objects/world/stopwatch.md) | `stopwatch.ts` reducer and `parseStopwatch`, `stopwatch.svelte.ts`, Home best-lap (`pages/Home.svelte`), Clock lap readout (`pages/Clock.svelte`) |
| Clock tick step or precision API (`now("second"|"minute")`) | [clock-tick](../objects/world/clock-tick.md) | `tick.svelte.ts`, every `now()` reader (Clock, Home, Weather, Music, MusicBar, finance store, Island mood); a second-precision reader wakes once per second |
| Time formatting (`formatter` cache, `parts`, `duration`) | [time-format](../objects/world/time-format.md) | `time.ts`, `weather.ts` helpers, `modules/clock.ts`, `tests/unit/lib/time.test.ts`, `tests/unit/lib/modules/weather.test.ts` |
| `ClockTool` union or the four tool stages | [clock-page](../objects/world/clock-page.md) | `modules/clock.ts`, `pages/Clock.svelte` (`TOOLS`, stages), the page-state owner in `island/Island.svelte` (`ontool` caller) |
| Open-Meteo request fields or URL | [weather-forecast](../objects/world/weather-forecast.md) | `weather.ts`, `CACHE_KEY` (`wisp.weather.v2`, bump it when the stored shape changes), `tests/unit/lib/modules/weather.test.ts` |
| `WeatherData` / `Hour` / `Sky` / `SunEvent` types | [weather-forecast](../objects/world/weather-forecast.md), [weather-sky](../objects/world/weather-sky.md), [clock-page](../objects/world/clock-page.md) | `weather.ts` (`Hour`) and (`SunEvent`), `sky.ts` (imports), `atmos.ts` (imports), `modules/clock.ts` (imports `WeatherDaily`), `ui/SkyChart.svelte`, `ui/Atmos.svelte` (`ui/atmos`) |
| WMO code table (`wmo()`) or Atmos strengths | [weather-sky](../objects/world/weather-sky.md), [weather-forecast](../objects/world/weather-forecast.md) | `weather.ts`, `atmos.ts` and `planes`, `tests/unit/lib/modules/sky.test.ts`, `tests/unit/lib/modules/atmos.test.ts`; the Atmos layer is also used on Home (`pages/Home.svelte`), and `ui/WeatherMedallion.svelte` imports `ramp` from `sky.ts` |
| `locate` command return type or cache TTL | [location-lookup](../objects/world/location-lookup.md), [weather-forecast](../objects/world/weather-forecast.md) | `location.rs` and `CACHE_TTL`, `platform/window.ts`, `weather.svelte.ts` (null is treated as denied) |
| Finance event names (`finance:quotes`, `finance:ticks`, `finance:status`) or payload shape | [finance-live-quotes](../objects/world/finance-live-quotes.md), [finance-store](../objects/world/finance-store.md) | `finance.rs`, `platform/finance.ts` (listeners and `RustQuote`), `modules/finance.svelte.ts` |
| `finance_watch` empty-list handling or `GRACE_STOP_SECS` | [finance-live-quotes](../objects/world/finance-live-quotes.md), [process: finance watch](../processes/world-finance-watch-lifecycle.md) | `finance.rs`, `finance.rs`, `finance.svelte.ts` (`watch([])` on unmount), `pages/Finance.svelte` |
| Stream endpoints, WS timeouts or tick semantics (`WS_*`, `parse_*` for Yahoo, Coinbase, Kraken) | [finance-live-quotes](../objects/world/finance-live-quotes.md) | `finance.rs`, `run_*_stream`, tests in `apps/desktop/src-tauri/tests/finance.rs` |
| `FinanceDataSource` interface (`modules/finance.ts`) | [finance-store](../objects/world/finance-store.md), [finance-charts](../objects/world/finance-charts.md), [finance-sentiment](../objects/world/finance-sentiment.md), [finance-news](../objects/world/finance-news.md) | `platform/finance.ts` (Tauri source), `modules/financeFixtures.ts` `createFixtureSource`, `modules/finance.svelte.ts` |
| Finance quote cache key `wisp.finance.cache.v1` or persist delay | [finance-store](../objects/world/finance-store.md) | `modules/finance.svelte.ts`, `flushPersist`, `tests/unit/lib/modules/finance.test.ts` |
| Chart TTLs, timeframe map or Kraken/Yahoo fallback | [finance-charts](../objects/world/finance-charts.md) | `finance.rs` (`timeframe`, `kraken_timeframe`, `chart_ttl`), `load_chart`, `modules/finance.svelte.ts`, `ui/finance/MarketChart.svelte` |
| Sentiment thresholds, VIX regime or Fear & Greed mapping | [finance-sentiment](../objects/world/finance-sentiment.md) | `modules/financeSentiment.ts`, `modules/finance.svelte.ts`, `tests/unit/lib/modules/financeSentiment.test.ts`, `ui/finance/SentimentView.svelte` |
| RSS feed list, headline caps or id-to-URL map | [finance-news](../objects/world/finance-news.md) | `finance.rs`, `finance_news`, `insert_headline_url`, `finance_open`, `platform/finance.ts` |
| `ASSET_LOGOS` or `logoFor` | [finance-store](../objects/world/finance-store.md) | `modules/financeLogos.ts:22,89`, `ui/finance/AssetBadge.svelte` |

Notes:
- Leftover or ghost found: none in this cluster. Every card's nouns are wired (grep of importers and Tauri handler names).
- Sound output (`modules/sound.svelte.ts`) matched the scope but is audio output and belongs to the `music`/`machine` cluster; not carded here.
