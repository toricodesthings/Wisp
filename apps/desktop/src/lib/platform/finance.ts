import { invoke, isTauri } from "@tauri-apps/api/core";
import { listen } from "@tauri-apps/api/event";
import { createLogger } from "../log.ts";
import {
    displaySymbolFor,
    metaFor,
    type AssetMeta,
    type AssetQuote,
    type FinanceDataSource,
    type FinanceStatus,
    type MarketKind,
    type OhlcPoint,
    yahooSymbolFor,
} from "../modules/finance.ts";
import { classifyHeadlineMood } from "../modules/financeSentiment.ts";

type RustQuote = {
    symbol: string;
    name?: string;
    exchange?: string;
    instrumentType?: string;
    price: number;
    prevClose: number;
    currency: string;
    kind: MarketKind;
    marketTime: number;
    open?: boolean;
    delayed: boolean;
    spark: number[];
    dayHigh: number | null;
    dayLow: number | null;
    volume: number | null;
};

type RustQuotesPayload = {
    quotes: Record<string, RustQuote>;
    fx: Record<string, number>;
};

type RustChartPayload = {
    candles: OhlcPoint[];
    open: boolean;
};

type RustSearchHit = {
    symbol: string;
    name: string;
    kind: MarketKind;
    exchange: string;
    instrumentType?: string;
};

type RustSentimentPayload = {
    spy: number[];
    vix: number[];
    fng: number[];
    fetchedAt: number;
};

type RustHeadline = {
    id: string;
    symbol: string;
    market: MarketKind;
    source: string;
    publishedAt: number;
    title: string;
};

function descriptors(raw: RustQuote, display: string) {
    const meta = metaFor(display);
    const known: Partial<AssetMeta> = meta ?? {};
    return {
        name: known.name ?? raw.name ?? display,
        exchange: raw.exchange ?? known.exchange ?? "",
        instrumentType: raw.instrumentType ?? known.instrumentType,
        delayed: raw.delayed || known.delayed,
    };
}

function mapRustQuote(raw: RustQuote): AssetQuote {
    const display = displaySymbolFor(raw.symbol);
    return {
        symbol: display,
        yahooSymbol: raw.symbol,
        ...descriptors(raw, display),
        market: raw.kind,
        price: raw.price,
        prevClose: raw.prevClose,
        currency: raw.currency,
        marketTime: raw.marketTime,
        open: raw.open ?? raw.kind === "crypto",
        spark: raw.spark,
        dayHigh: raw.dayHigh ?? undefined,
        dayLow: raw.dayLow ?? undefined,
        volume: raw.volume ?? undefined,
    };
}

const log = createLogger("platform:finance");

function createTauriSource(): FinanceDataSource {
    return {
        async watch(symbols, currency) {
            const yahooSymbols = symbols.map(yahooSymbolFor);
            await invoke("finance_watch", { symbols: yahooSymbols, currency }).catch((err) =>
                log.error("IPC finance_watch failed", err, { kind: "ipc", cmd: "finance_watch" }),
            );
        },
        async retry() {
            await invoke("finance_retry").catch((err) =>
                log.error("IPC finance_retry failed", err, { kind: "ipc", cmd: "finance_retry" }),
            );
        },
        async chart(symbol, tf) {
            const res = await invoke<RustChartPayload>("finance_chart", {
                symbol: yahooSymbolFor(symbol),
                tf,
            });
            return { candles: res.candles, open: res.open };
        },
        async search(query) {
            const hits = await invoke<RustSearchHit[]>("finance_search", { q: query });
            return hits.map((h) => ({
                symbol: displaySymbolFor(h.symbol),
                yahooSymbol: h.symbol,
                name: h.name,
                market: h.kind,
                exchange: h.exchange,
                instrumentType: h.instrumentType,
            }));
        },
        async btcDominance() {
            try {
                return await invoke<number | null>("finance_btc_dominance");
            } catch (err) {
                log.error("IPC finance_btc_dominance failed", err, { kind: "ipc", cmd: "finance_btc_dominance" });
                return null;
            }
        },
        async sentiment() {
            try {
                return await invoke<RustSentimentPayload | null>("finance_sentiment");
            } catch (err) {
                log.error("IPC finance_sentiment failed", err, { kind: "ipc", cmd: "finance_sentiment" });
                return null;
            }
        },
        async news(stocks, pins) {
            try {
                const items = await invoke<RustHeadline[]>("finance_news", {
                    stocks: stocks.map(yahooSymbolFor),
                    pins,
                });
                return items.map((item) => ({
                    id: item.id,
                    symbol: item.symbol,
                    market: item.market,
                    source: item.source,
                    publishedAt: item.publishedAt,
                    title: item.title,
                    mood: classifyHeadlineMood(item.title),
                }));
            } catch (err) {
                log.error("IPC finance_news failed", err, { kind: "ipc", cmd: "finance_news" });
                return [];
            }
        },
        async openHeadline(id) {
            await invoke("finance_open", { id }).catch((err) =>
                log.error("IPC finance_open failed", err, { kind: "ipc", cmd: "finance_open" }),
            );
        },
        onQuotes(handler) {
            const off = listen<RustQuotesPayload>("finance:quotes", (event) => {
                const payload = event.payload;
                if (!payload) return;
                const mapped: Record<string, AssetQuote> = {};
                for (const raw of Object.values(payload.quotes ?? {})) {
                    const q = mapRustQuote(raw);
                    mapped[q.symbol] = q;
                }
                handler(mapped, payload.fx ?? {});
            });
            return () => void off.then((unlisten) => unlisten());
        },
        onTicks(handler) {
            const off = listen<Record<string, number>>("finance:ticks", (event) => {
                const prices: Record<string, number> = {};
                for (const [sym, price] of Object.entries(event.payload ?? {})) prices[displaySymbolFor(sym)] = price;
                handler(prices);
            });
            return () => void off.then((unlisten) => unlisten());
        },
        onStatus(handler) {
            const off = listen<FinanceStatus>("finance:status", (event) => {
                if (event.payload) handler(event.payload);
            });
            return () => void off.then((unlisten) => unlisten());
        },
    };
}

export const previewFixtures = __WISP_PREVIEW__ && !isTauri() ? await import("../modules/financeFixtures.ts") : null;

export const createFinanceSource = (): FinanceDataSource =>
    previewFixtures ? previewFixtures.createFixtureSource() : createTauriSource();
