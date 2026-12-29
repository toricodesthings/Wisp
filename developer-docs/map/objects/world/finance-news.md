---
type: object
cluster: world
universe: live # live | leftover | ghost
status: verified
description: Headlines from Yahoo stock RSS and CNBC, CoinDesk, Cointelegraph; opens the article in the browser
cites: [apps/desktop/src-tauri/src/finance.rs, apps/desktop/src/lib/platform/finance.ts, apps/desktop/src/lib/modules/finance.svelte.ts, apps/desktop/src/lib/modules/financeSentiment.ts, apps/desktop/src/lib/modules/finance.ts, apps/desktop/src/lib/pages/Finance.svelte]
stamp: 401ee3b952eb
---

# Finance news

`finance_news` merges RSS feeds for the pinned stocks and the three fixed market feeds into one deduplicated list of up to 12 headlines. Each headline carries an id; the Rust side keeps the article URL for that id and opens it only on request, so the webview never supplies a URL.

## Why this shape

The UI sends an id, never a URL (`finance_open` takes `id`, `apps/desktop/src-tauri/src/finance.rs:2061`), so a headline cannot be used to open an arbitrary address. Each headline's mood is a keyword match done in TypeScript (`classifyHeadlineMood`), not a model call.

## Shape

- Feeds: CNBC `apps/desktop/src-tauri/src/finance.rs:26`, CoinDesk `:27`, Cointelegraph `:28`; per-stock Yahoo RSS via `yahoo_rss_url` `:1916`.
- Caps: `NEWS_STOCK_CAP = 8` `:40`; `HEADLINE_URL_CAP = 128` `:39`; `RSS_CACHE_CAP = 32` `:38`.
- Command `finance_news(stocks, pins)`: `apps/desktop/src-tauri/src/finance.rs:1928-1929`. News cache check `:1936`; per-feed parse `parse_rss` `:1995`; fixed feeds `:2022-2024`; dedupe to 12 at `:2037` (`dedupe_headlines` `:917`); URL map insert `:2040`.
- RSS ETag cache entry `RssCacheEntry` `apps/desktop/src-tauri/src/finance.rs:945-951`.
- URL map: `insert_headline_url` `:1006`, `lookup_headline_url` `:1015`.
- `finance_open(id)`: `apps/desktop/src-tauri/src/finance.rs:2060-2064`, calls `open_url_async`.
- Headline type: `apps/desktop/src-tauri/src/finance.rs:140-147`.
- UI bridge: `news` `apps/desktop/src/lib/platform/finance.ts:148-167` (adds `mood` at `:161`); `openHeadline` `:168-172`.
- Store: `apps/desktop/src/lib/modules/finance.svelte.ts:353` (`news(stocks, pins)`), `:361` (`openHeadline`).
- Mood: `classifyHeadlineMood` `apps/desktop/src/lib/modules/financeSentiment.ts:97`.

## Connected to

- **owns:** the RSS cache and the headline id → URL map (Rust, in memory).
- **owned-by:** [finance-store](finance-store.md).
- **joins:** [finance-sentiment](finance-sentiment.md) (mood helper lives beside the sentiment scoring); `pages/Finance.svelte` (news list).
- **looks-like-but-is-not:** the Yahoo RSS used here (headline feed) is not the Yahoo quote REST in [finance-live-quotes](finance-live-quotes.md).

## If you change this

- **Hits:** `finance.rs` news and open commands and their id map; `platform/finance.ts` `RustHeadline` and the mapping to `HeadlineItem`; `financeSentiment.ts` mood keywords; any news list in `pages/Finance.svelte`.
- **Does not hit:** the article URL format; it is never sent to the UI, so changing how URLs are stored does not change the id the UI sees.

## See

- Source: `apps/desktop/src-tauri/src/finance.rs`, `apps/desktop/src/lib/platform/finance.ts`
- Rules: `apps/desktop/src-tauri/AGENTS.md`
