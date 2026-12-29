---
type: object
cluster: world
universe: live # live | leftover | ghost
status: verified
description: Price charts: Kraken OHLC for crypto, Yahoo chart otherwise, timeframe and TTL cache in Rust
cites: [apps/desktop/src-tauri/src/finance.rs, apps/desktop/src/lib/platform/finance.ts, apps/desktop/src/lib/modules/finance.svelte.ts, apps/desktop/src/lib/modules/finance.ts, apps/desktop/src/lib/ui/finance/MarketChart.svelte, apps/desktop/tests/unit/lib/modules/finance.test.ts, apps/desktop/src/lib/pages/Finance.svelte, apps/desktop/src/lib/modules/sky.ts, apps/desktop/src/lib/modules/clock.ts]
stamp: db0776170112
---

# Finance charts

`finance_chart` returns OHLC candles for one symbol and timeframe. Crypto (`-USD`) tries Kraken's public OHLC first and falls back to Yahoo's chart API; other symbols use Yahoo. Results are cached in Rust with a per-timeframe TTL.

## Why this shape

Kraken is tried first for `-USD` symbols, so Yahoo is only the fallback (`apps/desktop/src-tauri/src/finance.rs:1736`, `:1741-1742`). Chart TTLs are short for intraday frames and long for multi-month ones (`chart_ttl`, `apps/desktop/src-tauri/src/finance.rs:225-232`), so a 1H chart refreshes within 30 s and a 1Y chart within 30 min.

## Shape

- The page keeps the newest 12 charts: `keepChart` (`apps/desktop/src/lib/modules/finance.ts:720`).

- Command `finance_chart(symbol, tf)`: `apps/desktop/src-tauri/src/finance.rs:1703-1704` (validated by `valid_chart_symbol`, `:1695-1701`); work in `load_chart` `:1715`.
- Crypto branch on `symbol.ends_with("-USD")`: `apps/desktop/src-tauri/src/finance.rs:1722`; Kraken call `:1723-1736`; Yahoo fallback `:1741-1756`.
- Timeframe maps: Yahoo `timeframe` `apps/desktop/src-tauri/src/finance.rs:158-170` (1H = 5d/1m, keep 60 bars); Kraken `kraken_timeframe` `:172`.
- Parsers: `parse_kraken_ohlc` `:185`, `parse_chart` `:352`.
- Rust cache: `CHART_CACHE_CAP = 64` `:38`; `insert_chart` `:985-995`; `chart_ttl` `:225-232`; in-flight merge via `chart_flight` (`Singleflight`, field at `:949`).
- UI: `apps/desktop/src/lib/platform/finance.ts:114-120` (invoke, maps to `{candles, open}`); store `loadChart` `apps/desktop/src/lib/modules/finance.svelte.ts:301-315`; read path `:219-232`; `candles` converted with the chosen currency through `convertCandles` `apps/desktop/src/lib/modules/finance.ts:421`.
- Page: `apps/desktop/src/lib/pages/Finance.svelte:226` calls `loadChart` for the visible symbol.
- Types: `OhlcPoint` `apps/desktop/src/lib/modules/finance.ts:11`, Rust `Candle` `apps/desktop/src-tauri/src/finance.rs:74-80`, `ChartPayload` `:84-87`.

## Connected to

- **owns:** the Rust chart cache and the in-flight merge.
- **owned-by:** [finance-live-quotes](finance-live-quotes.md) (same symbol list and `open` flag).
- **joins:** [finance-store](finance-store.md) (`loadChart`, `withLivePrice`); `ui/finance/MarketChart.svelte` draws candles or line.
- **looks-like-but-is-not:** `modules/sky.ts` [weather-sky](weather-sky.md) (weather temperature chart, unrelated); the Clock page fuse (`modules/clock.ts`, a timer ribbon).

## If you change this

- **Hits:** `finance.rs` chart functions and `chart_ttl`; `OhlcPoint`/`Candle` field names (`t,o,h,l,c`); `platform/finance.ts` `RustChartPayload`; `tests/unit/lib/modules/finance.test.ts`; `ui/finance/MarketChart.svelte`.
- **Does not hit:** the quote stream. A chart fetch never changes `quotes`, except `withSessionOpen` marking the session open (`apps/desktop/src/lib/modules/finance.svelte.ts:309`).

## See

- Source: `apps/desktop/src-tauri/src/finance.rs`, `apps/desktop/src/lib/modules/finance.svelte.ts`
- Rules: `apps/desktop/src-tauri/AGENTS.md`
