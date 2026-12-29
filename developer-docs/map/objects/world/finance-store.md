---
type: object
cluster: world
universe: live # live | leftover | ghost
status: verified
description: Finance client store: quotes, symbols, tick merge, persisted quotes, staleness, logos, fixtures
cites: [apps/desktop/src/lib/modules/finance.ts, apps/desktop/src/lib/modules/finance.svelte.ts, apps/desktop/src/lib/modules/financeFixtures.ts, apps/desktop/src/lib/modules/financeLogos.ts, apps/desktop/src/lib/platform/finance.ts, apps/desktop/src/lib/ui/finance/AssetBadge.svelte, apps/desktop/tests/unit/lib/modules/finance.test.ts, apps/desktop/src/lib/pages/Finance.svelte]
stamp: d6b911e5697a
---

# Finance store

The reactive `finance` object (`modules/finance.svelte.ts`) holds the quotes, charts, sentiment and news the Finance page shows. Its pure helpers (types, symbol mapping, tick merge, candle conversion, staleness) are in `modules/finance.ts`. It talks to Rust only through the `FinanceDataSource` interface.

## Why this shape

The store is source-agnostic: `FinanceDataSource` (`finance.ts:87`) is implemented by the Tauri client and by the browser-preview fixtures. Quotes are persisted so the page has numbers after a restart, but the cache is written at most every 30 s during streaming (`apps/desktop/src/lib/modules/finance.svelte.ts:37-38`, `:281-284`), so the disk is not hit per tick.

## Shape

- Types and `FinanceDataSource`: `finance.ts:4-101` (interface at `:87`); `FinanceStatus` `:76`.
- Defaults: `DEFAULT_PINS` `finance.ts:119`; `STALE_AFTER_MS = 90 000` `:120`; `isStale` `:501-504` (stale after 90 s, or at 3 failures).
- Symbol mapping: `SYMBOL_TO_YAHOO` `:122`, `yahooSymbolFor` `:140`, `displaySymbolFor` `:144`.
- Tick merge and candle helpers: `withSessionOpen` `:249`, `applyQuoteTicks` `:260`, `withLivePrice` `:348`, `convertCandles` `:421`.
- Persistence key `wisp.finance.cache.v1`: `apps/desktop/src/lib/modules/finance.svelte.ts:37`; `flushPersist` `:286-290`.
- Live clock for the store: `now("second")` from [clock-tick](clock-tick.md), `apps/desktop/src/lib/modules/finance.svelte.ts:159`.
- Chart and series reads: `apps/desktop/src/lib/modules/finance.svelte.ts:219-232` (see [finance-charts](finance-charts.md)).
- Sentiment and news entry points: `apps/desktop/src/lib/modules/finance.svelte.ts:317-331`, `:353`, `:361`.
- Fixtures: `financeFixtures.ts` is loaded only when `__WISP_PREVIEW__ && !isTauri()` (`apps/desktop/src/lib/platform/finance.ts:203`); `FIXTURE_QUOTES` defined at `apps/desktop/src/lib/modules/financeFixtures.ts:214`, used as the placeholder at `apps/desktop/src/lib/modules/finance.svelte.ts:222`; `createFixtureSource` `apps/desktop/src/lib/modules/financeFixtures.ts:275`.
- Logos: `ASSET_LOGOS` `apps/desktop/src/lib/modules/financeLogos.ts:22`, `logoFor` `:89`; drawn by `ui/finance/AssetBadge.svelte`.
- Page: `Finance.svelte` mounts the store (`:213`) and unmounts it (`:217`).

## Connected to

- **owns:** the `wisp.finance.cache.v1` entry.
- **owned-by:** none; the Finance page owns its lifecycle.
- **joins:** [finance-live-quotes](finance-live-quotes.md) (the Tauri source); [finance-charts](finance-charts.md), [finance-sentiment](finance-sentiment.md), [finance-news](finance-news.md) (methods on the same store).
- **looks-like-but-is-not:** [finance-live-quotes](finance-live-quotes.md) (the feed, not the store).

## If you change this

- **Hits:** `finance.ts` (types shared with `platform/finance.ts`, `ui/finance/**`); `finance.svelte.ts`; `financeFixtures.ts` (must keep matching `FinanceDataSource`, or the preview breaks); `tests/unit/lib/modules/finance.test.ts`; the `wisp.finance.cache.v1` shape (bump the version if it changes).
- **Does not hit:** the Rust feed. Changing a store helper does not change what Rust emits.

## See

- Source: `apps/desktop/src/lib/modules/finance.ts`, `apps/desktop/src/lib/modules/finance.svelte.ts`
- Rules: `apps/desktop/AGENTS.md` (preview fixtures, Svelte)
