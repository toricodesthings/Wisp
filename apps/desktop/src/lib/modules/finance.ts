import type { CurrencyCode } from "../settings.ts";

export type MarketKind = "stock" | "crypto" | "metal" | "bond";
export type FinanceView = "all" | "stocks" | "crypto" | "sentiment";
export type Timeframe = "1H" | "4H" | "1D" | "1W" | "1M" | "3M" | "1Y" | "All";
export type ChartMode = "line" | "candle";
export type MoodKind = "up" | "flat" | "down";
export type FinanceError = "offline" | "unavailable" | null;

export type OhlcPoint = {
    t: number;
    o: number;
    h: number;
    l: number;
    c: number;
};

export type AssetQuote = {
    symbol: string;
    yahooSymbol: string;
    name: string;
    market: MarketKind;
    exchange: string;
    instrumentType?: string;
    price: number;
    prevClose: number;
    currency: string;
    marketTime: number;
    open: boolean;
    delayed?: boolean;
    spark: number[];
    dayHigh?: number;
    dayLow?: number;
    volume?: number;
    stats?: [string, string][];
};

export type SearchHit = {
    symbol: string;
    yahooSymbol: string;
    name: string;
    market: MarketKind;
    exchange: string;
    instrumentType?: string;
    price?: number;
    currency?: string;
};

export type BtcDominance = {
    percent: number;
    fetchedAt: number;
};

export type SentimentSnapshot = {
    score: number;
    partial: boolean;
    equities: number | null;
    crypto: number | null;
    yesterday: number | null;
    lastWeek: number | null;
    vix: number | null;
    fetchedAt: number;
};

export type HeadlineItem = {
    id: string;
    symbol: string;
    market: MarketKind;
    source: string;
    publishedAt: number;
    mood: MoodKind;
    title: string;
};

export type FinanceStatus = {
    live: boolean;
    fetchedAt: number | null;
    error: FinanceError;
};

export type ChartSeries = {
    candles: OhlcPoint[];
    open: boolean;
};

export type FinanceDataSource = {
    watch(symbols: string[], currency: CurrencyCode): Promise<void>;
    retry(): Promise<void>;
    chart(symbol: string, tf: Timeframe): Promise<ChartSeries>;
    search(query: string): Promise<SearchHit[]>;
    btcDominance(): Promise<number | null>;
    sentiment(): Promise<{ spy: number[]; vix: number[]; fng: number[]; fetchedAt: number } | null>;
    news(stocks: string[], pins: string[]): Promise<HeadlineItem[]>;
    openHeadline(id: string): Promise<void>;
    onQuotes(
        handler: (quotes: Record<string, AssetQuote>, fx: Record<string, number>) => void,
    ): (() => void) | undefined;
    onTicks(handler: (prices: Record<string, number>) => void): (() => void) | undefined;
    onStatus(handler: (status: FinanceStatus) => void): (() => void) | undefined;
};

export type FlipSlot = {
    char: string;
    prev?: string;
    dir?: "up" | "down";
    rolling: boolean;
};

export type GridRect = {
    x: number;
    y: number;
    w: number;
    h: number;
};

export const FOCUS_TIMEFRAMES: readonly Timeframe[] = ["1H", "4H", "1D", "1W", "1M", "1Y"];
export const FULL_TIMEFRAMES: readonly Timeframe[] = ["1H", "4H", "1D", "1W", "1M", "3M", "1Y", "All"];
export const DEFAULT_PINS: readonly string[] = ["NVDA", "BTC", "AAPL", "ETH", "XAU", "US10Y", "SOL", "MSFT"];
export const STALE_AFTER_MS = 90_000;

export const SYMBOL_TO_YAHOO: Record<string, string> = {
    BTC: "BTC-USD",
    ETH: "ETH-USD",
    SOL: "SOL-USD",
    LINK: "LINK-USD",
    AVAX: "AVAX-USD",
    XAU: "GC=F",
    XAG: "SI=F",
    US10Y: "^TNX",
    US5Y: "^FVX",
    US30Y: "^TYX",
    US3M: "^IRX",
};

const YAHOO_TO_SYMBOL: Record<string, string> = Object.fromEntries(
    Object.entries(SYMBOL_TO_YAHOO).map(([display, yahoo]) => [yahoo, display]),
);

export function yahooSymbolFor(symbol: string): string {
    return SYMBOL_TO_YAHOO[symbol] ?? symbol;
}

export function displaySymbolFor(yahooSymbol: string): string {
    if (YAHOO_TO_SYMBOL[yahooSymbol]) return YAHOO_TO_SYMBOL[yahooSymbol];
    if (yahooSymbol.endsWith("-USD") && yahooSymbol.length > 4) return yahooSymbol.slice(0, -4);
    return yahooSymbol;
}

export function diffFlipDigits(prev: string, next: string, dir: "up" | "down" | "flat"): FlipSlot[] {
    if (!prev || prev === next || dir === "flat") {
        return [...next].map((char) => ({ char, rolling: false }));
    }
    const sameLen = prev.length === next.length;
    let firstDiff = 0;
    while (firstDiff < next.length && firstDiff < prev.length && prev[firstDiff] === next[firstDiff]) {
        firstDiff++;
    }
    return [...next].map((char, i) => {
        const isDigit = char >= "0" && char <= "9";
        if (!isDigit || i < firstDiff) return { char, rolling: false };
        const oldChar = sameLen ? prev[i] : prev[prev.length - (next.length - i)];
        if (sameLen && oldChar === char) return { char, rolling: false };
        return { char, prev: oldChar ?? "", dir, rolling: true };
    });
}

export function formatAge(seconds: number): string {
    const s = Math.max(0, Math.floor(seconds));
    if (s < 60) return `Updated ${s}s ago`;
    const m = Math.floor(s / 60);
    if (m < 60) return `Updated ${m}m ago`;
    const h = Math.floor(m / 60);
    return `Updated ${h}h ago`;
}

export function formatRelativeTime(publishedAtMs: number, nowMs: number): string {
    const s = Math.max(0, Math.floor((nowMs - publishedAtMs) / 1000));
    if (s < 60) return "now";
    const m = Math.floor(s / 60);
    if (m < 60) return `${m}m`;
    const h = Math.floor(m / 60);
    if (h < 24) return `${h}h`;
    return `${Math.floor(h / 24)}d`;
}

export function sentimentBand(score: number): "fear" | "neutral" | "greed" {
    if (score < 45) return "fear";
    if (score > 55) return "greed";
    return "neutral";
}

export function sentimentLabel(score: number): string {
    const band = sentimentBand(score);
    return band === "fear" ? "Fear" : band === "greed" ? "Greed" : "Neutral";
}

export function computeScrubIndex(clientX: number, rectLeft: number, rectWidth: number, count: number): number {
    if (count <= 1 || rectWidth <= 0) return 0;
    const ratio = (clientX - rectLeft) / rectWidth;
    const clamped = Math.max(0, Math.min(1, ratio));
    return Math.round(clamped * (count - 1));
}

export function predictDropSlot(
    point: { x: number; y: number },
    velocity: { vx: number; vy: number },
    rects: readonly GridRect[],
    currentIndex: number,
    leadMs = 45,
    hysteresis = 0.2,
): number {
    if (rects.length === 0) return 0;
    const clampedCurrent = Math.max(0, Math.min(rects.length - 1, currentIndex));
    const vx = Math.max(-1.8, Math.min(1.8, velocity.vx));
    const vy = Math.max(-1.8, Math.min(1.8, velocity.vy));
    const px = point.x + vx * leadMs;
    const py = point.y + vy * leadMs;

    let bestIdx = clampedCurrent;
    let bestDist = Infinity;
    for (let i = 0; i < rects.length; i++) {
        const r = rects[i];
        const cx = r.x + r.w / 2;
        const cy = r.y + r.h / 2;
        const dx = px - cx;
        const dy = py - cy;
        const d = dx * dx + dy * dy;
        if (d < bestDist) {
            bestDist = d;
            bestIdx = i;
        }
    }
    if (bestIdx === clampedCurrent) return clampedCurrent;

    const cur = rects[clampedCurrent];
    const cand = rects[bestIdx];
    const sameRow = Math.abs(cur.y - cand.y) < Math.max(cur.h, cand.h) * 0.5;
    if (sameRow) {
        const movingRight = cand.x > cur.x;
        const penetration = movingRight ? (px - cand.x) / cand.w : (cand.x + cand.w - px) / cand.w;
        if (penetration < hysteresis) return clampedCurrent;
    } else {
        const movingDown = cand.y > cur.y;
        const penetration = movingDown ? (py - cand.y) / cand.h : (cand.y + cand.h - py) / cand.h;
        if (penetration < hysteresis) return clampedCurrent;
    }
    return bestIdx;
}

export function withSessionOpen(
    quotes: Record<string, AssetQuote>,
    symbol: string,
    open: boolean,
): Record<string, AssetQuote> {
    const existing = quotes[symbol];
    if (!existing || existing.open === open) return quotes;
    return { ...quotes, [symbol]: { ...existing, open } };
}

/** Moves streamed prices onto known quotes; a trade changes nothing else, and change and percent derive from price. */
export function applyQuoteTicks(
    quotes: Record<string, AssetQuote>,
    prices: Readonly<Record<string, number>>,
): Record<string, AssetQuote> {
    let next = quotes;
    for (const [symbol, price] of Object.entries(prices)) {
        const q = next[symbol];
        if (!q || q.price === price) continue;
        if (next === quotes) next = { ...quotes };
        next[symbol] = { ...q, price };
    }
    return next;
}

/** Folds a dense series into at most `maxBuckets` exact OHLC candles. */
export function downsampleCandles(candles: readonly OhlcPoint[], maxBuckets = 120): OhlcPoint[] {
    if (candles.length <= maxBuckets) return [...candles];
    const out: OhlcPoint[] = [];
    for (let b = 0; b < maxBuckets; b++) {
        const from = Math.floor((b * candles.length) / maxBuckets);
        const to = Math.floor(((b + 1) * candles.length) / maxBuckets);
        const slice = candles.slice(from, to);
        out.push({
            t: slice[slice.length - 1].t,
            o: slice[0].o,
            h: Math.max(...slice.map((c) => c.h)),
            l: Math.min(...slice.map((c) => c.l)),
            c: slice[slice.length - 1].c,
        });
    }
    return out;
}

/** Largest-triangle-three-buckets on (t, close), always keeping the first, last, highest and lowest close. */
export function downsamplePoints(candles: readonly OhlcPoint[], maxPoints = 240): OhlcPoint[] {
    const n = candles.length;
    if (n <= maxPoints) return [...candles];
    const keep = new Set<number>([0, n - 1]);
    let hi = 0;
    let lo = 0;
    for (let i = 1; i < n; i++) {
        if (candles[i].c > candles[hi].c) hi = i;
        if (candles[i].c < candles[lo].c) lo = i;
    }
    keep.add(hi).add(lo);
    const step = (n - 2) / (maxPoints - 2);
    let prev = 0;
    for (let b = 0; b < maxPoints - 2; b++) {
        const from = Math.floor(b * step) + 1;
        const to = Math.min(n - 1, Math.floor((b + 1) * step) + 1);
        const nextFrom = to;
        const nextTo = Math.min(n, Math.floor((b + 2) * step) + 1);
        let ax = 0;
        let ay = 0;
        const span = Math.max(1, nextTo - nextFrom);
        for (let i = nextFrom; i < nextFrom + span && i < n; i++) {
            ax += candles[i].t;
            ay += candles[i].c;
        }
        ax /= span;
        ay /= span;
        let best = from;
        let bestArea = -1;
        for (let i = from; i < to; i++) {
            const area = Math.abs(
                (candles[prev].t - ax) * (candles[i].c - candles[prev].c) -
                    (candles[prev].t - candles[i].t) * (ay - candles[prev].c),
            );
            if (area > bestArea) {
                bestArea = area;
                best = i;
            }
        }
        keep.add(best);
        prev = best;
    }
    return [...keep].sort((a, b) => a - b).map((i) => candles[i]);
}

export function withLivePrice(candles: OhlcPoint[], price: number): OhlcPoint[] {
    const last = candles.at(-1);
    if (!last || !Number.isFinite(price)) return candles;
    return [...candles.slice(0, -1), { ...last, h: Math.max(last.h, price), l: Math.min(last.l, price), c: price }];
}

export function isOfKind(market: MarketKind, view: Exclude<FinanceView, "sentiment">): boolean {
    return view === "all" || (market === "crypto") === (view === "crypto");
}

export function recordRecent(recent: readonly string[], symbol: string, max = 5): string[] {
    const clean = symbol.trim().toUpperCase();
    if (!clean) return [...recent];
    return [clean, ...recent.filter((s) => s !== clean)].slice(0, max);
}

export function matchAssets(assets: readonly AssetQuote[], query: string): AssetQuote[] {
    const q = query.trim().toLowerCase();
    if (!q) return [];
    const prefix: AssetQuote[] = [];
    const contains: AssetQuote[] = [];
    for (const a of assets) {
        const sym = a.symbol.toLowerCase();
        const name = a.name.toLowerCase();
        if (sym.startsWith(q)) prefix.push(a);
        else if (sym.includes(q) || name.includes(q)) contains.push(a);
    }
    return [...prefix, ...contains];
}

const MINOR_UNITS: Record<string, string> = {
    GBp: "GBP",
    GBX: "GBP",
    ZAc: "ZAR",
    ILA: "ILS",
};

export function normalizeMinor(price: number, currency: string): { price: number; currency: string } {
    const major = MINOR_UNITS[currency];
    if (major) return { price: price / 100, currency: major };
    return { price, currency };
}

export function convertible(q: Pick<AssetQuote, "market" | "instrumentType" | "currency">): boolean {
    if (q.market === "bond") return false;
    if (q.instrumentType === "INDEX") return false;
    return Boolean(q.currency && q.currency.trim());
}

export function fxPair(from: string, to: string): string | null {
    const f = (MINOR_UNITS[from] ?? from).trim().toUpperCase();
    const t = to.trim().toUpperCase();
    if (!f || !t || f === t) return null;
    return `${f}${t}=X`;
}

export function convertQuotePrice(
    price: number,
    quote: Pick<AssetQuote, "market" | "instrumentType" | "currency">,
    targetCurrency: CurrencyCode,
    fxRates: Readonly<Record<string, number>>,
): { price: number; currency: string } {
    const norm = normalizeMinor(price, quote.currency);
    if (!convertible(quote)) return norm;
    const pair = fxPair(norm.currency, targetCurrency);
    if (!pair) return { price: norm.price, currency: norm.currency };
    const rate = fxRates[pair];
    if (typeof rate !== "number" || !Number.isFinite(rate) || rate <= 0) {
        return norm;
    }
    return { price: norm.price * rate, currency: targetCurrency };
}

export function convertCandles(
    candles: readonly OhlcPoint[],
    quote: Pick<AssetQuote, "market" | "instrumentType" | "currency">,
    targetCurrency: CurrencyCode,
    fxRates: Readonly<Record<string, number>>,
): OhlcPoint[] {
    if (candles.length === 0) return [];
    const scale = convertQuotePrice(1, quote, targetCurrency, fxRates).price;
    if (!Number.isFinite(scale) || scale === 1) return [...candles];
    return candles.map((c) => ({ t: c.t, o: c.o * scale, h: c.h * scale, l: c.l * scale, c: c.c * scale }));
}

export function formatAssetPrice(price: number, currency: string, kind: MarketKind): string {
    if (!Number.isFinite(price)) return "—";
    if (kind === "bond") return `${price.toFixed(3)}%`;
    const digits = numberDigits(price, currency);
    if (!currency) return new Intl.NumberFormat("en-US", digits).format(price);
    try {
        return new Intl.NumberFormat("en-US", { style: "currency", currency, ...digits }).format(price);
    } catch {
        return `${currency} ${new Intl.NumberFormat("en-US", digits).format(price)}`;
    }
}

function numberDigits(value: number, currency: string): Intl.NumberFormatOptions {
    const abs = Math.abs(value);
    if (abs > 0 && abs < 1 && currency !== "JPY") {
        return { minimumSignificantDigits: 4, maximumSignificantDigits: 4 };
    }
    const digits = currency === "JPY" ? 0 : 2;
    return { minimumFractionDigits: digits, maximumFractionDigits: digits };
}

export function formatSignedDelta(delta: number, currency: string, kind: MarketKind): string {
    if (!Number.isFinite(delta)) return "—";
    const sign = delta > 0 ? "+" : delta < 0 ? "−" : "";
    const abs = Math.abs(delta);
    if (kind === "bond") return `${sign}${abs.toFixed(3)}`;
    return `${sign}${new Intl.NumberFormat("en-US", numberDigits(abs, currency)).format(abs)}`;
}

export function formatSignedPct(price: number, prevClose: number, kind: MarketKind): string {
    const diff = price - prevClose;
    if (!Number.isFinite(diff)) return "—";
    const sign = diff > 0 ? "+" : diff < 0 ? "−" : "";
    if (kind === "bond") {
        const bp = Math.abs(diff * 100);
        return `${sign}${bp.toFixed(1)} bp`;
    }
    if (!prevClose) return "0.00%";
    const pct = (Math.abs(diff) / Math.abs(prevClose)) * 100;
    return `${sign}${pct.toFixed(2)}%`;
}

function clock12(d: Date, omitZeroMinutes: boolean): string {
    const h24 = d.getHours();
    const m = d.getMinutes();
    const h12 = h24 % 12 || 12;
    const suffix = h24 < 12 ? "am" : "pm";
    if (omitZeroMinutes) return m === 0 ? `${h12} ${suffix}` : `${h12}:${String(m).padStart(2, "0")}`;
    return `${h12}:${String(m).padStart(2, "0")} ${suffix}`;
}

export function formatAxisTime(tsMs: number, tf: Timeframe): string {
    const d = new Date(tsMs);
    if (tf === "1H" || tf === "4H" || tf === "1D") return clock12(d, true);
    if (tf === "1W" || tf === "1M" || tf === "3M") {
        return d.toLocaleDateString("en-US", { month: "short", day: "numeric" });
    }
    return d.toLocaleDateString("en-US", { month: "short", year: "2-digit" });
}

export function formatScrubTime(tsMs: number, tf: Timeframe): string {
    const d = new Date(tsMs);
    if (tf === "1H" || tf === "4H" || tf === "1D") return clock12(d, false);
    return d.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
}

export const hasPrice = (q: { price: number }) => Number.isFinite(q.price);

export function isStale(fetchedAt: number | null, nowMs: number, failures = 0): boolean {
    if (failures >= 3) return true;
    if (fetchedAt === null) return true;
    return nowMs - fetchedAt > STALE_AFTER_MS;
}

export type FinanceCache = {
    quotes: Record<string, AssetQuote>;
    fetchedAt: number;
};

function finiteOrUndefined(v: unknown): number | undefined {
    return typeof v === "number" && Number.isFinite(v) ? v : undefined;
}

export function parseCache(raw: string | null): FinanceCache | null {
    if (!raw) return null;
    let data: unknown;
    try {
        data = JSON.parse(raw);
    } catch {
        return null;
    }
    if (!data || typeof data !== "object") return null;
    const obj = data as Record<string, unknown>;
    if (typeof obj.fetchedAt !== "number" || !Number.isFinite(obj.fetchedAt)) return null;
    if (!obj.quotes || typeof obj.quotes !== "object" || Array.isArray(obj.quotes)) return null;
    const quotes: Record<string, AssetQuote> = {};
    for (const [key, val] of Object.entries(obj.quotes as Record<string, unknown>)) {
        if (!val || typeof val !== "object") continue;
        const q = val as Record<string, unknown>;
        if (
            typeof q.symbol === "string" &&
            typeof q.price === "number" &&
            Number.isFinite(q.price) &&
            typeof q.prevClose === "number" &&
            Number.isFinite(q.prevClose) &&
            typeof q.currency === "string" &&
            (q.market === "stock" || q.market === "crypto" || q.market === "metal" || q.market === "bond")
        ) {
            quotes[key] = {
                symbol: q.symbol,
                yahooSymbol: typeof q.yahooSymbol === "string" ? q.yahooSymbol : yahooSymbolFor(q.symbol),
                name: typeof q.name === "string" ? q.name : q.symbol,
                market: q.market,
                exchange: typeof q.exchange === "string" ? q.exchange : "",
                instrumentType: typeof q.instrumentType === "string" ? q.instrumentType : undefined,
                price: q.price,
                prevClose: q.prevClose,
                currency: q.currency,
                marketTime: typeof q.marketTime === "number" && Number.isFinite(q.marketTime) ? q.marketTime : 0,
                open: typeof q.open === "boolean" ? q.open : false,
                delayed: typeof q.delayed === "boolean" ? q.delayed : undefined,
                spark: Array.isArray(q.spark) ? q.spark.filter((n): n is number => typeof n === "number") : [],
                dayHigh: finiteOrUndefined(q.dayHigh),
                dayLow: finiteOrUndefined(q.dayLow),
                volume: finiteOrUndefined(q.volume),
            };
        }
    }
    return { quotes, fetchedAt: obj.fetchedAt };
}

export type AssetMeta = Pick<
    AssetQuote,
    "symbol" | "yahooSymbol" | "name" | "market" | "exchange" | "instrumentType" | "currency" | "delayed"
>;

// What the app knows about each popular asset before (or without) live data: the names shown and the add-tray suggestions.
export const ASSET_META: readonly AssetMeta[] = [
    {
        symbol: "NVDA",
        yahooSymbol: "NVDA",
        name: "NVIDIA",
        market: "stock",
        exchange: "NASDAQ",
        instrumentType: "EQUITY",
        currency: "USD",
    },
    {
        symbol: "BTC",
        yahooSymbol: "BTC-USD",
        name: "Bitcoin",
        market: "crypto",
        exchange: "",
        instrumentType: "CRYPTOCURRENCY",
        currency: "USD",
    },
    {
        symbol: "AAPL",
        yahooSymbol: "AAPL",
        name: "Apple",
        market: "stock",
        exchange: "NASDAQ",
        instrumentType: "EQUITY",
        currency: "USD",
    },
    {
        symbol: "ETH",
        yahooSymbol: "ETH-USD",
        name: "Ethereum",
        market: "crypto",
        exchange: "",
        instrumentType: "CRYPTOCURRENCY",
        currency: "USD",
    },
    {
        symbol: "XAU",
        yahooSymbol: "GC=F",
        name: "Gold (futures)",
        market: "metal",
        exchange: "COMEX",
        instrumentType: "FUTURE",
        currency: "USD",
        delayed: true,
    },
    {
        symbol: "US10Y",
        yahooSymbol: "^TNX",
        name: "10Y Treasury",
        market: "bond",
        exchange: "Yield",
        instrumentType: "INDEX",
        currency: "",
    },
    {
        symbol: "SOL",
        yahooSymbol: "SOL-USD",
        name: "Solana",
        market: "crypto",
        exchange: "",
        instrumentType: "CRYPTOCURRENCY",
        currency: "USD",
    },
    {
        symbol: "MSFT",
        yahooSymbol: "MSFT",
        name: "Microsoft",
        market: "stock",
        exchange: "NASDAQ",
        instrumentType: "EQUITY",
        currency: "USD",
    },
    {
        symbol: "TSLA",
        yahooSymbol: "TSLA",
        name: "Tesla",
        market: "stock",
        exchange: "NASDAQ",
        instrumentType: "EQUITY",
        currency: "USD",
    },
    {
        symbol: "LINK",
        yahooSymbol: "LINK-USD",
        name: "Chainlink",
        market: "crypto",
        exchange: "",
        instrumentType: "CRYPTOCURRENCY",
        currency: "USD",
    },
    {
        symbol: "XAG",
        yahooSymbol: "SI=F",
        name: "Silver (futures)",
        market: "metal",
        exchange: "COMEX",
        instrumentType: "FUTURE",
        currency: "USD",
        delayed: true,
    },
    {
        symbol: "US5Y",
        yahooSymbol: "^FVX",
        name: "5Y Treasury",
        market: "bond",
        exchange: "Yield",
        instrumentType: "INDEX",
        currency: "",
    },
    {
        symbol: "US30Y",
        yahooSymbol: "^TYX",
        name: "30Y Treasury",
        market: "bond",
        exchange: "Yield",
        instrumentType: "INDEX",
        currency: "",
    },
    {
        symbol: "US3M",
        yahooSymbol: "^IRX",
        name: "3M Treasury",
        market: "bond",
        exchange: "Yield",
        instrumentType: "INDEX",
        currency: "",
    },
    {
        symbol: "SPY",
        yahooSymbol: "SPY",
        name: "S&P 500 ETF",
        market: "stock",
        exchange: "NYSE",
        instrumentType: "ETF",
        currency: "USD",
    },
    {
        symbol: "AVAX",
        yahooSymbol: "AVAX-USD",
        name: "Avalanche",
        market: "crypto",
        exchange: "",
        instrumentType: "CRYPTOCURRENCY",
        currency: "USD",
    },
];

const META_BY_SYMBOL = new Map(ASSET_META.map((m) => [m.symbol, m]));

export const metaFor = (symbol: string): AssetMeta | undefined => META_BY_SYMBOL.get(symbol);
