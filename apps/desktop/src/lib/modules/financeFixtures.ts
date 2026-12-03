import {
    ASSET_META,
    matchAssets,
    type AssetMeta,
    type AssetQuote,
    type BtcDominance,
    type FinanceDataSource,
    type FinanceStatus,
    type HeadlineItem,
    type OhlcPoint,
    type SentimentSnapshot,
    type Timeframe,
} from "./finance.ts";

export function buildFixtureCandles(series: readonly number[], prevClose: number, tf: Timeframe): OhlcPoint[] {
    const now = Date.now();
    const stepMs: Record<Timeframe, number> = {
        "1H": 60_000 * 3,
        "4H": 60_000 * 12,
        "1D": 60_000 * 18,
        "1W": 3_600_000 * 6,
        "1M": 86_400_000,
        "3M": 86_400_000 * 3,
        "1Y": 86_400_000 * 14,
        All: 86_400_000 * 60,
    };
    const dt = stepMs[tf];
    const start = now - (series.length - 1) * dt;
    const min = Math.min(...series, prevClose);
    const max = Math.max(...series, prevClose);
    const span = max - min || 1;
    return series.map((close, i) => {
        const open = i === 0 ? prevClose : series[i - 1];
        const wobble = ((i * 19 + 7) % 11) / 11;
        const hi = Math.max(open, close) + span * (0.03 + wobble * 0.04);
        const lo = Math.min(open, close) - span * (0.025 + (1 - wobble) * 0.035);
        return { t: start + i * dt, o: open, h: hi, l: lo, c: close };
    });
}

const NOW_SEC = Math.floor(Date.now() / 1000);

const MARKET_DATA: Record<string, Omit<AssetQuote, keyof AssetMeta>> = {
    NVDA: {
        price: 142.84,
        prevClose: 139.38,
        marketTime: NOW_SEC,
        open: true,
        spark: [139.2, 139.6, 139.1, 140.2, 140.8, 140.3, 141.4, 141.9, 141.6, 142.1, 142.5, 142.3, 142.84],
        stats: [
            ["Open", "$139.60"],
            ["High", "$143.18"],
            ["Low", "$138.95"],
            ["Volume", "42.8M"],
            ["Mkt Cap", "$3.51T"],
        ],
    },
    BTC: {
        price: 96428,
        prevClose: 93494,
        marketTime: NOW_SEC,
        open: true,
        spark: [93400, 93800, 93620, 94150, 94680, 94390, 95120, 95600, 95480, 95910, 96240, 96120, 96428],
        stats: [
            ["24h High", "$97,180"],
            ["24h Low", "$93,210"],
            ["24h Vol", "$48.6B"],
            ["Prev close", "$93,494"],
            ["Mkt Cap", "$1.91T"],
        ],
    },
    AAPL: {
        price: 234.18,
        prevClose: 232.23,
        marketTime: NOW_SEC,
        open: true,
        spark: [232.4, 232.1, 232.8, 233.1, 232.9, 233.5, 233.4, 233.9, 233.6, 234.0, 233.85, 234.18],
        stats: [
            ["Open", "$232.40"],
            ["High", "$234.62"],
            ["Low", "$231.90"],
            ["Volume", "38.2M"],
            ["Mkt Cap", "$3.56T"],
        ],
    },
    ETH: {
        price: 3412.5,
        prevClose: 3437.25,
        marketTime: NOW_SEC,
        open: true,
        spark: [3442, 3451, 3440, 3432, 3438, 3429, 3420, 3425, 3418, 3415, 3419, 3412.5],
        stats: [
            ["24h High", "$3,468"],
            ["24h Low", "$3,380"],
            ["24h Vol", "$19.4B"],
            ["Gas", "12 gwei"],
            ["Mkt Cap", "$411B"],
        ],
    },
    XAU: {
        price: 2684.5,
        prevClose: 2673.55,
        marketTime: NOW_SEC,
        open: true,
        spark: [2673, 2675, 2674, 2678, 2677, 2680, 2682, 2681, 2683, 2685, 2683.8, 2684.5],
        stats: [
            ["Open", "$2,673.55"],
            ["High", "$2,692.10"],
            ["Low", "$2,668.40"],
            ["Unit", "1 troy oz"],
            ["Session", "Futures"],
        ],
    },
    US10Y: {
        price: 4.185,
        prevClose: 4.217,
        marketTime: NOW_SEC,
        open: true,
        spark: [4.22, 4.225, 4.218, 4.212, 4.215, 4.205, 4.198, 4.202, 4.194, 4.19, 4.188, 4.185],
        stats: [
            ["Prev", "4.217%"],
            ["High", "4.231%"],
            ["Low", "4.172%"],
            ["Maturity", "10 Year"],
            ["Source", "CBOE"],
        ],
    },
    SOL: {
        price: 238.4,
        prevClose: 227.4,
        marketTime: NOW_SEC,
        open: true,
        spark: [227, 229, 228, 231, 233, 232, 235, 236, 235.5, 237, 238.4],
        stats: [
            ["24h High", "$241.20"],
            ["24h Low", "$225.80"],
            ["24h Vol", "$7.9B"],
            ["Mkt Cap", "$113B"],
            ["Session", "24/7"],
        ],
    },
    MSFT: {
        price: 428.6,
        prevClose: 423.85,
        marketTime: NOW_SEC,
        open: true,
        spark: [423.8, 424.5, 424.1, 425.2, 426.0, 425.6, 426.8, 427.4, 427.1, 428.1, 428.6],
        stats: [
            ["Open", "$424.10"],
            ["High", "$429.40"],
            ["Low", "$423.25"],
            ["Volume", "18.6M"],
            ["Mkt Cap", "$3.19T"],
        ],
    },
    TSLA: {
        price: 348.2,
        prevClose: 353.8,
        marketTime: NOW_SEC,
        open: true,
        spark: [354, 353.2, 354.5, 352.1, 351.4, 352.0, 350.3, 349.5, 350.1, 348.9, 348.2],
    },
    LINK: {
        price: 24.82,
        prevClose: 23.96,
        marketTime: NOW_SEC,
        open: true,
        spark: [23.9, 24.1, 24.0, 24.25, 24.4, 24.3, 24.55, 24.62, 24.58, 24.74, 24.82],
    },
    XAG: {
        price: 31.42,
        prevClose: 31.21,
        marketTime: NOW_SEC,
        open: true,
        spark: [31.2, 31.25, 31.18, 31.3, 31.35, 31.32, 31.4, 31.42],
    },
    US5Y: {
        price: 4.062,
        prevClose: 4.084,
        marketTime: NOW_SEC,
        open: true,
        spark: [4.09, 4.085, 4.08, 4.075, 4.07, 4.065, 4.062],
    },
    US30Y: {
        price: 4.395,
        prevClose: 4.412,
        marketTime: NOW_SEC,
        open: true,
        spark: [4.42, 4.415, 4.41, 4.405, 4.4, 4.395],
    },
    US3M: {
        price: 4.31,
        prevClose: 4.315,
        marketTime: NOW_SEC,
        open: true,
        spark: [4.315, 4.314, 4.313, 4.312, 4.311, 4.31],
    },
    SPY: {
        price: 602.14,
        prevClose: 598.48,
        marketTime: NOW_SEC,
        open: true,
        spark: [598.5, 599.1, 599.8, 600.2, 600.9, 601.5, 602.14],
    },
    AVAX: {
        price: 41.2,
        prevClose: 39.85,
        marketTime: NOW_SEC,
        open: true,
        spark: [39.8, 40.1, 40.3, 40.2, 40.6, 40.9, 41.2],
    },
};

export const FIXTURE_QUOTES: readonly AssetQuote[] = ASSET_META.map((m): AssetQuote =>
    Object.assign({}, m, MARKET_DATA[m.symbol]),
);

export const FIXTURE_MAP: Record<string, AssetQuote> = Object.fromEntries(FIXTURE_QUOTES.map((q) => [q.symbol, q]));

export const FIXTURE_DOMINANCE: BtcDominance = {
    percent: 56.2,
    fetchedAt: Date.now(),
};

export const FIXTURE_SENTIMENT: SentimentSnapshot = {
    score: 68,
    partial: false,
    equities: 64,
    crypto: 74,
    yesterday: 64,
    lastWeek: 57,
    vix: 13.8,
    fetchedAt: Date.now() - 180_000,
};

export const FIXTURE_HEADLINES: readonly HeadlineItem[] = [
    {
        id: "fx-1",
        symbol: "NVDA",
        market: "stock",
        source: "Reuters",
        publishedAt: Date.now() - 12 * 60_000,
        mood: "up",
        title: "AI data-center demand lifts NVIDIA outlook ahead of next quarter",
    },
    {
        id: "fx-2",
        symbol: "BTC",
        market: "crypto",
        source: "CoinDesk",
        publishedAt: Date.now() - 28 * 60_000,
        mood: "up",
        title: "Spot Bitcoin inflows top $620M as ETF demand returns",
    },
    {
        id: "fx-3",
        symbol: "AAPL",
        market: "stock",
        source: "Bloomberg",
        publishedAt: Date.now() - 44 * 60_000,
        mood: "flat",
        title: "Apple supply chain holds steady ahead of spring hardware refresh",
    },
    {
        id: "fx-4",
        symbol: "US10Y",
        market: "bond",
        source: "WSJ",
        publishedAt: Date.now() - 60 * 60_000,
        mood: "flat",
        title: "Treasury yields ease slightly after steady services inflation print",
    },
];

export function createFixtureSource(): FinanceDataSource {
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
        onTicks: () => undefined,
        onStatus(handler) {
            statusHandlers.add(handler);
            return () => {
                statusHandlers.delete(handler);
            };
        },
    };
}
