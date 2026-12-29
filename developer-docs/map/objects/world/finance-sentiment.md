---
type: object
cluster: world
universe: live # live | leftover | ghost
status: verified
description: Market mood score from SPY and VIX plus crypto Fear & Greed, and BTC dominance from CoinPaprika
cites: [apps/desktop/src-tauri/src/finance.rs, apps/desktop/src/lib/modules/financeSentiment.ts, apps/desktop/src/lib/modules/finance.svelte.ts, apps/desktop/src/lib/platform/finance.ts, apps/desktop/src/lib/pages/Finance.svelte, apps/desktop/src/lib/ui/finance/SentimentView.svelte, apps/desktop/tests/unit/lib/modules/financeSentiment.test.ts]
stamp: a57aed3a3546
---

# Finance sentiment

The sentiment view combines an equities mood (SPY trend and VIX regime) with the crypto Fear & Greed index into one score, and shows BTC dominance next to it. Rust fetches the raw series and caches them; the pure scoring is in `modules/financeSentiment.ts`.

## Why this shape

The score is computed in TypeScript from raw series, so the thresholds can change without a Rust release. Rust only fetches and caches. Each source is optional: a missing one makes the combined score `partial` instead of failing (`apps/desktop/src/lib/modules/finance.svelte.ts:106-113`).

## Shape

- Rust `finance_sentiment` (command `:1869-1870`): 15 min cache at `:1873`; SPY 1 y, VIX `^VIX` 3 mo (`%5EVIX` in the URL) at `:1877-1878`; Fear & Greed at `:1880`, endpoint `ALTERNATIVE_FNG` `apps/desktop/src-tauri/src/finance.rs:25`.
- Series parsers: `fetch_close_series` `apps/desktop/src-tauri/src/finance.rs:1835`; `parse_fng` `:634`.
- Payload `SentimentPayload { spy, vix, fng, fetched_at }`: `apps/desktop/src-tauri/src/finance.rs:131-136`.
- Rust `finance_btc_dominance` (command `:1800`): 5 min cache at `:1804`; CoinPaprika `COINPAPRIKA_GLOBAL` `:24`; parser `parse_paprika` `:629`.
- Scoring: `vixRegime` `apps/desktop/src/lib/modules/financeSentiment.ts:26`, `computeEquitiesSentiment` `:46`, `combineSentiment` `:58`.
- Store: `refreshDominance` `apps/desktop/src/lib/modules/finance.svelte.ts:317-322`; `refreshSentiment` `:324-331`; `sentimentFrom` `:97-113` (reads `fng[0]`, `fng[1]` and `fng[7]` for today, yesterday and last week).
- Triggers: `apps/desktop/src/lib/pages/Finance.svelte:237` (sentiment), `:242` (dominance, only on the crypto view).
- UI bridge: `btcDominance` `apps/desktop/src/lib/platform/finance.ts:132-139`, `sentiment` `:140-147`.

## Connected to

- **owns:** the Rust sentiment and dominance caches (`FinanceState.sentiment`, `.dominance`).
- **owned-by:** [finance-store](finance-store.md) (store methods).
- **joins:** `ui/finance/SentimentView.svelte` (draws the score); [finance-news](finance-news.md) (`classifyHeadlineMood` is in the same file, used on headlines).
- **looks-like-but-is-not:** the raw Fear & Greed list from Alternative.me; the store keeps the combined value from `combineSentiment` as `sentiment.score` (`apps/desktop/src/lib/modules/finance.svelte.ts:100-106`).

## If you change this

- **Hits:** `financeSentiment.ts` and `tests/unit/lib/modules/financeSentiment.test.ts`; `finance.rs` sentiment and dominance commands and payload field names (`spy`, `vix`, `fng`, `fetchedAt`); `platform/finance.ts` `RustSentimentPayload`; `SentimentView.svelte`; `Finance.svelte` triggers.
- **Does not hit:** the quote stream and the chart cache.

## See

- Source: `apps/desktop/src/lib/modules/financeSentiment.ts`, `apps/desktop/src-tauri/src/finance.rs`
- Rules: `apps/desktop/src-tauri/AGENTS.md`
