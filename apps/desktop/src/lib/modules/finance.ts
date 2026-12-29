import { finite, flag, isRecord, jsonRecord, text } from "./parse.ts";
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

const clampTo = (value: number, min: number, max: number): number => Math.max(min, Math.min(max, value));

function nearestRect(rects: readonly GridRect[], px: number, py: number, fallback: number) {
    let index = fallback;
    let distance = Infinity;
    for (const [i, r] of rects.entries()) {
        const d = (px - (r.x + r.w / 2)) ** 2 + (py - (r.y + r.h / 2)) ** 2;
        if (d < distance) {
            distance = d;
            index = i;
        }
    }
    return index;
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
    const clampedCurrent = clampTo(currentIndex, 0, rects.length - 1);
    const vx = clampTo(velocity.vx, -1.8, 1.8);
    const vy = clampTo(velocity.vy, -1.8, 1.8);
    const px = point.x + vx * leadMs;
    const py = point.y + vy * leadMs;

    const bestIdx = nearestRect(rects, px, py, clampedCurrent);
    if (bestIdx === clampedCurrent) return clampedCurrent;
    const deep = penetration(rects[clampedCurrent], rects[bestIdx], px, py) >= hysteresis;
    return deep ? bestIdx : clampedCurrent;
}

/** How far the predicted point has crossed into the candidate tile, as a fraction of its size. */
function penetration(from: GridRect, to: GridRect, px: number, py: number): number {
    if (Math.abs(from.y - to.y) < Math.max(from.h, to.h) * 0.5) {
        return to.x > from.x ? (px - to.x) / to.w : (to.x + to.w - px) / to.w;
    }
    return to.y > from.y ? (py - to.y) / to.h : (to.y + to.h - py) / to.h;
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

function extremes(candles: readonly OhlcPoint[]): [number, number] {
    let hi = 0;
    let lo = 0;
    for (let i = 1; i < candles.length; i++) {
        if (candles[i].c > candles[hi].c) hi = i;
        if (candles[i].c < candles[lo].c) lo = i;
    }
    return [hi, lo];
}

function centroid(candles: readonly OhlcPoint[], from: number, to: number): { t: number; c: number } {
    const span = Math.max(1, to - from);
    const bucket = candles.slice(from, from + span);
    const sum = (pick: (p: OhlcPoint) => number) => bucket.reduce((total, p) => total + pick(p), 0);
    return { t: sum((p) => p.t) / span, c: sum((p) => p.c) / span };
}

function widestTriangle(
    candles: readonly OhlcPoint[],
    from: number,
    to: number,
    a: OhlcPoint,
    next: { t: number; c: number },
): number {
    let best = from;
    let bestArea = -1;
    for (let i = from; i < to; i++) {
        const area = Math.abs((a.t - next.t) * (candles[i].c - a.c) - (a.t - candles[i].t) * (next.c - a.c));
        if (area > bestArea) {
            bestArea = area;
            best = i;
        }
    }
    return best;
}

/** Largest-triangle-three-buckets on (t, close), always keeping the first, last, highest and lowest close. */
export function downsamplePoints(candles: readonly OhlcPoint[], maxPoints = 240): OhlcPoint[] {
    const n = candles.length;
    if (n <= maxPoints) return [...candles];
    const keep = new Set<number>([0, n - 1]);
    const [hi, lo] = extremes(candles);
    keep.add(hi).add(lo);
    const step = (n - 2) / (maxPoints - 2);
    let prev = 0;
    for (let b = 0; b < maxPoints - 2; b++) {
        const from = Math.floor(b * step) + 1;
        const to = Math.min(n - 1, Math.floor((b + 1) * step) + 1);
        const nextTo = Math.min(n, Math.floor((b + 2) * step) + 1);
        const best = widestTriangle(candles, from, to, candles[prev], centroid(candles, to, nextTo));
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

const MARKETS = ["stock", "crypto", "metal", "bond"] as const;

const optionalText = (value: unknown): string | undefined => (typeof value === "string" ? value : undefined);

function parseQuoteCore(q: Record<string, unknown>) {
    const symbol = optionalText(q.symbol);
    const price = finite(q.price);
    const prevClose = finite(q.prevClose);
    const currency = optionalText(q.currency);
    const market = MARKETS.find((m) => m === q.market);
    if (symbol === undefined || price === undefined || prevClose === undefined) return null;
    if (currency === undefined || market === undefined) return null;
    return { symbol, price, prevClose, currency, market };
}

function parseQuote(value: unknown): AssetQuote | null {
    if (!isRecord(value)) return null;
    const core = parseQuoteCore(value);
    if (!core) return null;
    return {
        ...core,
        yahooSymbol: optionalText(value.yahooSymbol) ?? yahooSymbolFor(core.symbol),
        name: text(value.name, core.symbol),
        exchange: text(value.exchange),
        instrumentType: optionalText(value.instrumentType),
        marketTime: finite(value.marketTime) ?? 0,
        open: flag(value.open, false),
        delayed: typeof value.delayed === "boolean" ? value.delayed : undefined,
        spark: Array.isArray(value.spark) ? value.spark.filter((n): n is number => typeof n === "number") : [],
        dayHigh: finite(value.dayHigh),
        dayLow: finite(value.dayLow),
        volume: finite(value.volume),
    };
}

export function parseCache(raw: string | null): FinanceCache | null {
    const data = jsonRecord(raw);
    const fetchedAt = finite(data?.fetchedAt);
    if (!data || fetchedAt === undefined || !isRecord(data.quotes) || Array.isArray(data.quotes)) return null;
    const quotes: Record<string, AssetQuote> = {};
    for (const [key, value] of Object.entries(data.quotes)) {
        const quote = parseQuote(value);
        if (quote) quotes[key] = quote;
    }
    return { quotes, fetchedAt };
}

export type AssetMeta = Pick<
    AssetQuote,
    "symbol" | "yahooSymbol" | "name" | "market" | "exchange" | "instrumentType" | "currency" | "delayed"
>;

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

export const CHARTS_KEPT = 12;

/** Keeps the newest charts only, so browsing symbols and ranges doesn't grow the page for as long as Wisp runs. */
export function keepChart(charts: Record<string, ChartSeries>, key: string, series: ChartSeries) {
    const others = Object.entries(charts).filter(([k]) => k !== key);
    return Object.fromEntries([...others.slice(1 - CHARTS_KEPT), [key, series]]) as Record<string, ChartSeries>;
}

export function toSearchHit(q: AssetMeta & { price?: number }, withPrice = true): SearchHit {
    return {
        symbol: q.symbol,
        yahooSymbol: q.yahooSymbol,
        name: q.name,
        market: q.market,
        exchange: q.exchange,
        instrumentType: q.instrumentType,
        price: withPrice ? q.price : undefined,
        currency: q.currency,
    };
}
