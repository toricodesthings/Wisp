import { invoke, isTauri } from "@tauri-apps/api/core";
import { listen } from "@tauri-apps/api/event";
import { createLogger } from "../log.ts";
import {
    buildFixtureCandles,
    displaySymbolFor,
    FIXTURE_DOMINANCE,
    FIXTURE_HEADLINES,
    FIXTURE_QUOTES,
    matchAssets,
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

const FIXTURE_BY_SYMBOL = new Map<string, AssetQuote>(FIXTURE_QUOTES.map((q) => [q.symbol, q]));

function mapRustQuote(raw: RustQuote): AssetQuote {
    const display = displaySymbolFor(raw.symbol);
    const meta = FIXTURE_BY_SYMBOL.get(display);
    return {
        symbol: display,
        yahooSymbol: raw.symbol,
        name: meta?.name ?? raw.name ?? display,
        market: raw.kind,
        exchange: raw.exchange ?? meta?.exchange ?? "",
        instrumentType: raw.instrumentType ?? meta?.instrumentType,
        price: raw.price,
        prevClose: raw.prevClose,
        currency: raw.currency,
        marketTime: raw.marketTime,
        open: raw.open ?? raw.kind === "crypto",
        delayed: raw.delayed || meta?.delayed,
        spark: raw.spark,
        dayHigh: raw.dayHigh ?? undefined,
        dayLow: raw.dayLow ?? undefined,
        volume: raw.volume ?? undefined,
    };
}

function createFixtureSource(): FinanceDataSource {
    const quotesMap = new Map<string, AssetQuote>(FIXTURE_QUOTES.map((q) => [q.symbol, { ...q, spark: [...q.spark] }]));
    const quoteHandlers = new Set<(quotes: Record<string, AssetQuote>, fx: Record<string, number>) => void>();
    const statusHandlers = new Set<(status: FinanceStatus) => void>();
    let timer = 0;

    const FX_PREVIEW: Record<string, number> = {
        "USDCAD=X": 1.4255,
        "USDEUR=X": 0.945,
        "USDGBP=X": 0.788,
        "USDJPY=X": 154.2,
        "USDAUD=X": 1.54,
        "USDCHF=X": 0.884,
    };

    const emitSnapshot = () => {
        const out: Record<string, AssetQuote> = {};
        for (const [k, v] of quotesMap) out[k] = { ...v };
        for (const h of quoteHandlers) h(out, FX_PREVIEW);
        for (const h of statusHandlers) h({ live: true, fetchedAt: Date.now(), error: null });
    };

    const pulseTick = () => {
        const candidates = ["NVDA", "BTC", "ETH", "SOL"];
        const sym = candidates[Math.floor(Math.random() * candidates.length)];
        const q = quotesMap.get(sym);
        if (!q) return;
        const step = sym === "BTC" ? 14 : sym === "ETH" ? 2.4 : 0.08;
        const delta = (Math.random() > 0.45 ? 1 : -1) * step;
        const nextPrice = Math.max(0.01, Number((q.price + delta).toFixed(sym === "BTC" ? 0 : 2)));
        const updated: AssetQuote = { ...q, price: nextPrice, spark: [...q.spark.slice(1), nextPrice] };
        quotesMap.set(sym, updated);
        for (const h of quoteHandlers) h({ [sym]: updated }, FX_PREVIEW);
        for (const h of statusHandlers) h({ live: true, fetchedAt: Date.now(), error: null });
    };

    return {
        async watch(symbols) {
            clearInterval(timer);
            if (symbols.length === 0) return;
            emitSnapshot();
            if (typeof window !== "undefined") {
                timer = window.setInterval(pulseTick, 15_000);
            }
        },
        async retry() {
            emitSnapshot();
        },
        async chart(symbol, tf) {
            const q = quotesMap.get(symbol) ?? FIXTURE_QUOTES[0];
            return { candles: buildFixtureCandles(q.spark, q.prevClose, tf), open: q.open };
        },
        async search(query) {
            return matchAssets([...quotesMap.values()], query).map((q) => ({
                symbol: q.symbol,
                yahooSymbol: q.yahooSymbol,
                name: q.name,
                market: q.market,
                exchange: q.exchange,
                instrumentType: q.instrumentType,
                price: q.price,
                currency: q.currency,
            }));
        },
        async btcDominance() {
            return FIXTURE_DOMINANCE.percent;
        },
        async sentiment() {
            return null;
        },
        async news() {
            return [...FIXTURE_HEADLINES];
        },
        async openHeadline() {},
        onQuotes(handler) {
            quoteHandlers.add(handler);
            return () => {
                quoteHandlers.delete(handler);
            };
        },
        onStatus(handler) {
            statusHandlers.add(handler);
            return () => {
                statusHandlers.delete(handler);
            };
        },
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
        onStatus(handler) {
            const off = listen<FinanceStatus>("finance:status", (event) => {
                if (event.payload) handler(event.payload);
            });
            return () => void off.then((unlisten) => unlisten());
        },
    };
}

export const isFinancePreview = () => !isTauri();

export function createFinanceSource(): FinanceDataSource {
    return isTauri() ? createTauriSource() : createFixtureSource();
}
