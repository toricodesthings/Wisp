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

export function withLivePrice(candles: OhlcPoint[], price: number): OhlcPoint[] {
    const last = candles.at(-1);
    if (!last || !Number.isFinite(price)) return candles;
    return [...candles.slice(0, -1), { ...last, h: Math.max(last.h, price), l: Math.min(last.l, price), c: price }];
}

export function reorderPins(pins: readonly string[], fromIndex: number, toIndex: number): string[] {
    if (fromIndex < 0 || toIndex < 0 || fromIndex >= pins.length || toIndex >= pins.length || fromIndex === toIndex) {
        return [...pins];
    }
    const next = [...pins];
    const [moved] = next.splice(fromIndex, 1);
    next.splice(toIndex, 0, moved);
    return next;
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

export const FIXTURE_QUOTES: readonly AssetQuote[] = [
    {
        symbol: "NVDA",
        yahooSymbol: "NVDA",
        name: "NVIDIA",
        market: "stock",
        exchange: "NASDAQ",
        instrumentType: "EQUITY",
        price: 142.84,
        prevClose: 139.38,
        currency: "USD",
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
    {
        symbol: "BTC",
        yahooSymbol: "BTC-USD",
        name: "Bitcoin",
        market: "crypto",
        exchange: "",
        instrumentType: "CRYPTOCURRENCY",
        price: 96428,
        prevClose: 93494,
        currency: "USD",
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
    {
        symbol: "AAPL",
        yahooSymbol: "AAPL",
        name: "Apple",
        market: "stock",
        exchange: "NASDAQ",
        instrumentType: "EQUITY",
        price: 234.18,
        prevClose: 232.23,
        currency: "USD",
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
    {
        symbol: "ETH",
        yahooSymbol: "ETH-USD",
        name: "Ethereum",
        market: "crypto",
        exchange: "",
        instrumentType: "CRYPTOCURRENCY",
        price: 3412.5,
        prevClose: 3437.25,
        currency: "USD",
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
    {
        symbol: "XAU",
        yahooSymbol: "GC=F",
        name: "Gold (futures)",
        market: "metal",
        exchange: "COMEX",
        instrumentType: "FUTURE",
        price: 2684.5,
        prevClose: 2673.55,
        currency: "USD",
        marketTime: NOW_SEC,
        open: true,
        delayed: true,
        spark: [2673, 2675, 2674, 2678, 2677, 2680, 2682, 2681, 2683, 2685, 2683.8, 2684.5],
        stats: [
            ["Open", "$2,673.55"],
            ["High", "$2,692.10"],
            ["Low", "$2,668.40"],
            ["Unit", "1 troy oz"],
            ["Session", "Futures"],
        ],
    },
    {
        symbol: "US10Y",
        yahooSymbol: "^TNX",
        name: "10Y Treasury",
        market: "bond",
        exchange: "Yield",
        instrumentType: "INDEX",
        price: 4.185,
        prevClose: 4.217,
        currency: "",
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
    {
        symbol: "SOL",
        yahooSymbol: "SOL-USD",
        name: "Solana",
        market: "crypto",
        exchange: "",
        instrumentType: "CRYPTOCURRENCY",
        price: 238.4,
        prevClose: 227.4,
        currency: "USD",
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
    {
        symbol: "MSFT",
        yahooSymbol: "MSFT",
        name: "Microsoft",
        market: "stock",
        exchange: "NASDAQ",
        instrumentType: "EQUITY",
        price: 428.6,
        prevClose: 423.85,
        currency: "USD",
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
    {
        symbol: "TSLA",
        yahooSymbol: "TSLA",
        name: "Tesla",
        market: "stock",
        exchange: "NASDAQ",
        instrumentType: "EQUITY",
        price: 348.2,
        prevClose: 353.8,
        currency: "USD",
        marketTime: NOW_SEC,
        open: true,
        spark: [354, 353.2, 354.5, 352.1, 351.4, 352.0, 350.3, 349.5, 350.1, 348.9, 348.2],
    },
    {
        symbol: "LINK",
        yahooSymbol: "LINK-USD",
        name: "Chainlink",
        market: "crypto",
        exchange: "",
        instrumentType: "CRYPTOCURRENCY",
        price: 24.82,
        prevClose: 23.96,
        currency: "USD",
        marketTime: NOW_SEC,
        open: true,
        spark: [23.9, 24.1, 24.0, 24.25, 24.4, 24.3, 24.55, 24.62, 24.58, 24.74, 24.82],
    },
    {
        symbol: "XAG",
        yahooSymbol: "SI=F",
        name: "Silver (futures)",
        market: "metal",
        exchange: "COMEX",
        instrumentType: "FUTURE",
        price: 31.42,
        prevClose: 31.21,
        currency: "USD",
        marketTime: NOW_SEC,
        open: true,
        delayed: true,
        spark: [31.2, 31.25, 31.18, 31.3, 31.35, 31.32, 31.4, 31.42],
    },
    {
        symbol: "US5Y",
        yahooSymbol: "^FVX",
        name: "5Y Treasury",
        market: "bond",
        exchange: "Yield",
        instrumentType: "INDEX",
        price: 4.062,
        prevClose: 4.084,
        currency: "",
        marketTime: NOW_SEC,
        open: true,
        spark: [4.09, 4.085, 4.08, 4.075, 4.07, 4.065, 4.062],
    },
    {
        symbol: "US30Y",
        yahooSymbol: "^TYX",
        name: "30Y Treasury",
        market: "bond",
        exchange: "Yield",
        instrumentType: "INDEX",
        price: 4.395,
        prevClose: 4.412,
        currency: "",
        marketTime: NOW_SEC,
        open: true,
        spark: [4.42, 4.415, 4.41, 4.405, 4.4, 4.395],
    },
    {
        symbol: "US3M",
        yahooSymbol: "^IRX",
        name: "3M Treasury",
        market: "bond",
        exchange: "Yield",
        instrumentType: "INDEX",
        price: 4.31,
        prevClose: 4.315,
        currency: "",
        marketTime: NOW_SEC,
        open: true,
        spark: [4.315, 4.314, 4.313, 4.312, 4.311, 4.31],
    },
    {
        symbol: "SPY",
        yahooSymbol: "SPY",
        name: "S&P 500 ETF",
        market: "stock",
        exchange: "NYSE",
        instrumentType: "ETF",
        price: 602.14,
        prevClose: 598.48,
        currency: "USD",
        marketTime: NOW_SEC,
        open: true,
        spark: [598.5, 599.1, 599.8, 600.2, 600.9, 601.5, 602.14],
    },
    {
        symbol: "AVAX",
        yahooSymbol: "AVAX-USD",
        name: "Avalanche",
        market: "crypto",
        exchange: "",
        instrumentType: "CRYPTOCURRENCY",
        price: 41.2,
        prevClose: 39.85,
        currency: "USD",
        marketTime: NOW_SEC,
        open: true,
        spark: [39.8, 40.1, 40.3, 40.2, 40.6, 40.9, 41.2],
    },
];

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
