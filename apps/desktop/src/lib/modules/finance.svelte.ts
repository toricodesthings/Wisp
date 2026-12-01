import { untrack } from "svelte";
import { SvelteSet } from "svelte/reactivity";
import { settings } from "../settings.svelte.ts";
import { move } from "./order.ts";
import { createFinanceSource, isFinancePreview } from "../platform/finance.ts";
import {
    convertCandles,
    convertQuotePrice,
    DEFAULT_PINS,
    FIXTURE_DOMINANCE,
    FIXTURE_HEADLINES,
    FIXTURE_QUOTES,
    FIXTURE_SENTIMENT,
    formatAssetPrice,
    formatSignedDelta,
    formatSignedPct,
    isStale,
    parseCache,
    recordRecent,
    type AssetQuote,
    type ChartSeries,
    type FinanceDataSource,
    type FinanceError,
    type HeadlineItem,
    type SearchHit,
    type SentimentSnapshot,
    type Timeframe,
    withLivePrice,
    withSessionOpen,
    yahooSymbolFor,
} from "./finance.ts";
import { combineSentiment, computeEquitiesSentiment } from "./financeSentiment.ts";

const PINS_KEY = "wisp.finance.pins.v1";
const RECENT_KEY = "wisp.finance.recent.v1";
const CACHE_KEY = "wisp.finance.cache.v1";

function loadStringList(key: string, fallback: readonly string[]): string[] {
    if (typeof localStorage === "undefined") return [...fallback];
    try {
        const raw = localStorage.getItem(key);
        if (!raw) return [...fallback];
        const parsed: unknown = JSON.parse(raw);
        if (!Array.isArray(parsed)) return [...fallback];
        const valid = parsed.filter((s): s is string => typeof s === "string" && s.trim().length > 0);
        return valid.length > 0 ? valid : [...fallback];
    } catch {
        return [...fallback];
    }
}

function saveJson(key: string, value: unknown) {
    if (typeof localStorage === "undefined") return;
    try {
        localStorage.setItem(key, JSON.stringify(value));
    } catch {
        // Ignore storage quota errors.
    }
}

const FIXTURE_MAP: Record<string, AssetQuote> = Object.fromEntries(FIXTURE_QUOTES.map((q) => [q.symbol, q]));
const EMPTY_SENTIMENT: SentimentSnapshot = {
    score: 50,
    partial: true,
    equities: null,
    crypto: null,
    yesterday: null,
    lastWeek: null,
    vix: null,
    fetchedAt: 0,
};

function placeholderQuote(symbol: string): AssetQuote {
    const meta = FIXTURE_MAP[symbol];
    return {
        symbol,
        yahooSymbol: meta?.yahooSymbol ?? yahooSymbolFor(symbol),
        name: meta?.name ?? symbol,
        market: meta?.market ?? "stock",
        exchange: meta?.exchange ?? "",
        instrumentType: meta?.instrumentType,
        price: Number.NaN,
        prevClose: Number.NaN,
        currency: meta?.currency ?? "USD",
        marketTime: 0,
        open: false,
        delayed: meta?.delayed,
        spark: [],
    };
}

class FinanceStore {
    private source: FinanceDataSource = createFinanceSource();
    private unsubQuotes?: () => void;
    private unsubStatus?: () => void;
    private activeCount = 0;
    private preview = isFinancePreview();

    pins = $state<string[]>(loadStringList(PINS_KEY, DEFAULT_PINS));
    extraWatch = $state<string[]>([]);
    recent = $state<string[]>(loadStringList(RECENT_KEY, []));
    selected = $state<string>(this.pins[0] ?? "NVDA");
    quotes = $state<Record<string, AssetQuote>>(this.preview ? { ...FIXTURE_MAP } : {});
    fx = $state<Record<string, number>>({});
    charts = $state<Record<string, ChartSeries>>({});
    live = $state(false);
    fetchedAt = $state<number | null>(null);
    error = $state<FinanceError>(null);
    dominance = $state<number | null>(this.preview ? FIXTURE_DOMINANCE.percent : null);
    sentiment = $state<SentimentSnapshot>(this.preview ? { ...FIXTURE_SENTIMENT } : { ...EMPTY_SENTIMENT });
    headlines = $state<HeadlineItem[]>(this.preview ? [...FIXTURE_HEADLINES] : []);
    searchResults = $state<SearchHit[]>([]);
    searching = $state(false);
    nowMs = $state(Date.now());
    private loadingCharts = new SvelteSet<string>();
    private sentimentLoading = $state(false);
    private newsLoading = $state(false);
    private ageTimer = 0;

    constructor() {
        if (typeof localStorage !== "undefined") {
            const cached = parseCache(localStorage.getItem(CACHE_KEY));
            if (cached) {
                this.quotes = this.preview ? { ...FIXTURE_MAP, ...cached.quotes } : { ...cached.quotes };
                this.fetchedAt = cached.fetchedAt;
            }
        }
    }

    stale = $derived(isStale(this.fetchedAt, this.nowMs, this.error ? 3 : 0));

    ageSeconds = $derived(this.fetchedAt === null ? 0 : Math.max(0, Math.floor((this.nowMs - this.fetchedAt) / 1000)));

    quotesPending = $derived(!this.preview && this.fetchedAt === null && this.error === null);

    sentimentPending = $derived(this.sentiment.fetchedAt === 0 && this.sentimentLoading);

    newsPending = $derived(this.headlines.length === 0 && this.newsLoading);

    pinnedQuotes = $derived(this.pins.map((sym) => this.quotes[sym] ?? placeholderQuote(sym)));

    activeQuote = $derived<AssetQuote>(
        this.quotes[this.selected] ??
            this.pinnedQuotes[0] ??
            (this.preview ? FIXTURE_QUOTES[0] : placeholderQuote(this.selected)),
    );

    watchSymbols = $derived.by(() => {
        const set = new Set<string>([...this.pins, ...this.recent, ...this.extraWatch]);
        if (this.selected) set.add(this.selected);
        return [...set];
    });

    priceOf(q: AssetQuote): {
        price: number;
        prevClose: number;
        currency: string;
        formatted: string;
        delta: string;
        pct: string;
        up: boolean;
        flat: boolean;
        high: number;
        low: number;
    } {
        const cur = convertQuotePrice(q.price, q, settings.currency, this.fx);
        const prev = convertQuotePrice(q.prevClose, q, settings.currency, this.fx);
        const diff = cur.price - prev.price;
        return {
            price: cur.price,
            prevClose: prev.price,
            currency: cur.currency,
            formatted: formatAssetPrice(cur.price, cur.currency, q.market),
            delta: formatSignedDelta(diff, cur.currency, q.market),
            pct: formatSignedPct(cur.price, prev.price, q.market),
            up: diff > 0,
            flat: diff === 0,
            high: convertQuotePrice(q.dayHigh ?? Number.NaN, q, settings.currency, this.fx).price,
            low: convertQuotePrice(q.dayLow ?? Number.NaN, q, settings.currency, this.fx).price,
        };
    }

    chartKey(symbol: string, tf: Timeframe): string {
        return `${symbol}:${tf}`;
    }

    chartFor(symbol: string, tf: Timeframe): ChartSeries {
        const key = this.chartKey(symbol, tf);
        const q = this.quotes[symbol] ?? (this.preview ? FIXTURE_QUOTES[0] : placeholderQuote(symbol));
        const cached = this.charts[key];
        if (!cached) return { candles: [], open: q.open };
        const candles = withLivePrice(cached.candles, q.price);
        return { candles: convertCandles(candles, q, settings.currency, this.fx), open: cached.open };
    }

    chartPending(symbol: string, tf: Timeframe): boolean {
        const key = this.chartKey(symbol, tf);
        return !this.charts[key] && this.loadingCharts.has(key);
    }

    mount(hidden: boolean) {
        this.activeCount++;
        if (this.activeCount === 1) {
            // Sources may emit synchronously inside a caller's effect; untracked so that effect doesn't depend on what it writes.
            this.unsubQuotes = this.source.onQuotes((incoming, fx) =>
                untrack(() => {
                    this.quotes = { ...this.quotes, ...incoming };
                    if (Object.keys(fx).length > 0) this.fx = { ...this.fx, ...fx };
                    saveJson(CACHE_KEY, { quotes: this.quotes, fetchedAt: Date.now() });
                }),
            );
            this.unsubStatus = this.source.onStatus((status) =>
                untrack(() => {
                    this.live = status.live;
                    if (status.fetchedAt !== null) this.fetchedAt = status.fetchedAt;
                    this.error = status.error;
                }),
            );
            if (typeof window !== "undefined") {
                this.ageTimer = window.setInterval(() => {
                    this.nowMs = Date.now();
                }, 1000);
            }
        }
        this.syncWatch(hidden);
    }

    unmount() {
        this.activeCount = Math.max(0, this.activeCount - 1);
        if (this.activeCount === 0) {
            this.unsubQuotes?.();
            this.unsubStatus?.();
            clearInterval(this.ageTimer);
            void this.source.watch([], settings.currency);
        }
    }

    syncWatch(hidden: boolean) {
        const list = hidden ? [] : this.watchSymbols;
        void this.source.watch(list, settings.currency);
    }

    async loadChart(symbol: string, tf: Timeframe) {
        const key = this.chartKey(symbol, tf);
        this.loadingCharts.add(key);
        try {
            const series = await this.source.chart(symbol, tf);
            if (series.candles.length > 0) {
                this.charts = { ...this.charts, [this.chartKey(symbol, tf)]: series };
                // An unchanged write would re-run the chart attachment forever.
                this.quotes = withSessionOpen(this.quotes, symbol, series.open);
            }
        } catch {
            // Keep cached or fixture chart.
        } finally {
            this.loadingCharts.delete(key);
        }
    }

    async refreshDominance() {
        const pct = await this.source.btcDominance();
        if (typeof pct === "number" && Number.isFinite(pct)) {
            this.dominance = pct;
        }
    }

    async refreshSentiment() {
        this.sentimentLoading = true;
        try {
            await this.loadSentiment();
        } finally {
            this.sentimentLoading = false;
        }
    }

    private async loadSentiment() {
        const raw = await this.source.sentiment();
        if (!raw) return;
        const eq = computeEquitiesSentiment(raw.spy, raw.vix);
        const cryptoToday = raw.fng.length > 0 ? raw.fng[0] : null;
        const cryptoYesterday = raw.fng.length > 1 ? raw.fng[1] : null;
        const cryptoLastWeek = raw.fng.length > 7 ? raw.fng[7] : null;
        const combined = combineSentiment(eq?.score ?? null, cryptoToday);
        if (!combined) return;
        const yCombined = combineSentiment(eq?.yesterday ?? null, cryptoYesterday);
        const wCombined = combineSentiment(eq?.lastWeek ?? null, cryptoLastWeek);
        this.sentiment = {
            score: combined.score,
            partial: combined.partial,
            equities: eq?.score ?? null,
            crypto: cryptoToday,
            yesterday: yCombined?.score ?? null,
            lastWeek: wCombined?.score ?? null,
            vix: eq?.vix ?? null,
            fetchedAt: raw.fetchedAt,
        };
    }

    async refreshNews() {
        this.newsLoading = true;
        try {
            await this.loadNews();
        } finally {
            this.newsLoading = false;
        }
    }

    private async loadNews() {
        const stocks = this.pins
            .map((s) => this.quotes[s])
            .filter((q): q is AssetQuote => Boolean(q) && q.market === "stock")
            .map((q) => q.symbol);
        const items = await this.source.news(stocks, this.pins);
        if (items.length > 0) {
            for (const h of items) h.market = this.quotes[h.symbol]?.market ?? h.market;
            this.headlines = items;
        }
    }

    async openHeadline(id: string) {
        await this.source.openHeadline(id);
    }

    async search(query: string) {
        const q = query.trim();
        if (!q) {
            this.searchResults = [];
            this.searching = false;
            return;
        }
        this.searching = true;
        try {
            this.searchResults = await this.source.search(q);
        } catch {
            this.searchResults = [];
        } finally {
            this.searching = false;
        }
    }

    private ensureQuoteFromHit(hit: SearchHit) {
        if (this.quotes[hit.symbol]) return;
        this.quotes = {
            ...this.quotes,
            [hit.symbol]: {
                symbol: hit.symbol,
                yahooSymbol: hit.yahooSymbol || yahooSymbolFor(hit.symbol),
                name: hit.name,
                market: hit.market,
                exchange: hit.exchange,
                instrumentType: hit.instrumentType,
                price: hit.price ?? Number.NaN,
                prevClose: hit.price ?? Number.NaN,
                currency: hit.currency ?? "USD",
                marketTime: 0,
                open: hit.market === "crypto",
                spark: [],
            },
        };
    }

    select(symbol: string) {
        this.selected = symbol;
        if (!this.quotes[symbol]) {
            const hit = this.searchResults.find((h) => h.symbol === symbol);
            if (hit) this.ensureQuoteFromHit(hit);
        }
        this.syncWatch(false);
    }

    pickFromSearch(hit: SearchHit) {
        this.ensureQuoteFromHit(hit);
        this.selected = hit.symbol;
        this.recent = recordRecent(this.recent, hit.symbol);
        saveJson(RECENT_KEY, this.recent);
        this.syncWatch(false);
    }

    isPinned(symbol: string): boolean {
        return this.pins.includes(symbol);
    }

    pin(symbol: string, hit?: SearchHit) {
        if (hit) this.ensureQuoteFromHit(hit);
        if (this.pins.includes(symbol)) return;
        this.pins = [...this.pins, symbol];
        saveJson(PINS_KEY, this.pins);
        this.syncWatch(false);
    }

    unpin(symbol: string) {
        if (!this.pins.includes(symbol)) return;
        this.pins = this.pins.filter((s) => s !== symbol);
        saveJson(PINS_KEY, this.pins);
        if (this.selected === symbol && this.pins.length > 0) {
            this.selected = this.pins[0];
        }
        this.syncWatch(false);
    }

    togglePin(symbol: string, hit?: SearchHit) {
        if (this.isPinned(symbol)) this.unpin(symbol);
        else this.pin(symbol, hit);
    }

    reorder(fromIndex: number, toIndex: number) {
        const next = move(this.pins, fromIndex, toIndex);
        this.pins = next;
        saveJson(PINS_KEY, this.pins);
    }

    async retry() {
        await this.source.retry();
        void this.refreshDominance();
    }
}

export const finance = new FinanceStore();
