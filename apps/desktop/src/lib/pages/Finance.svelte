<script lang="ts">
    import { untrack } from "svelte";
    import type { Page } from "../island/Shelf.svelte";
    import Shelf from "../island/Shelf.svelte";
    import { REACTIONS, financeMood, type Reaction } from "../mascot/mood.ts";
    import type { EmotionName } from "../mascot/rig.ts";
    import { finance } from "../modules/finance.svelte.ts";
    import {
        FIXTURE_QUOTES,
        FOCUS_TIMEFRAMES,
        formatAge,
        formatAssetPrice,
        formatScrubTime,
        hasPrice,
        FULL_TIMEFRAMES,
        type AssetQuote,
        type ChartMode,
        type FinanceView,
        isOfKind,
        type OhlcPoint,
        type SearchHit,
        type Timeframe,
    } from "../modules/finance.ts";
    import { holdFocus } from "../platform/window.ts";
    import { settings } from "../settings.svelte.ts";
    import Icon from "../ui/Icon.svelte";
    import type { IconName } from "../ui/icons.ts";
    import Button from "../ui/primitives/Button.svelte";
    import Skeleton from "../ui/primitives/Skeleton.svelte";
    import Segmented from "../ui/primitives/Segmented.svelte";
    import Search from "../ui/Search.svelte";
    import AssetBadge from "../ui/finance/AssetBadge.svelte";
    import FlipPrice from "../ui/finance/FlipPrice.svelte";
    import MarketChart from "../ui/finance/MarketChart.svelte";
    import MarketCustomizer from "../ui/finance/MarketCustomizer.svelte";
    import { ScrollRail } from "../ui/finance/scrollRail.svelte.ts";
    import SentimentView from "../ui/finance/SentimentView.svelte";

    type Props = {
        onnavigate: (page: Page) => void;
        onlook?: (x: number | null, y?: number) => void;
        onfeel?: (emotion: EmotionName | null) => void;
        oncue?: (reaction: Reaction | null) => void;
        hidden?: boolean;
    };
    let { onnavigate, onlook, onfeel, oncue, hidden = false }: Props = $props();

    type Kind = Exclude<FinanceView, "sentiment">;
    const VIEWS: readonly { id: FinanceView; label: string; icon: IconName }[] = [
        { id: "all", label: "All", icon: "markets" },
        { id: "stocks", label: "Stocks", icon: "finance" },
        { id: "crypto", label: "Crypto", icon: "coin" },
        { id: "sentiment", label: "Sentiment", icon: "gauge" },
    ];
    const KINDS = VIEWS.filter((v): v is (typeof VIEWS)[number] & { id: Kind } => v.id !== "sentiment");
    const SEARCH_LABEL: Record<Kind, string> = {
        all: "Search markets…",
        stocks: "Search stocks…",
        crypto: "Search crypto…",
    };
    const CHART_MODES: readonly { id: ChartMode; label: string; icon: "lineChart" | "candle" }[] = [
        { id: "line", label: "Line", icon: "lineChart" },
        { id: "candle", label: "Candles", icon: "candle" },
    ];

    let view = $state<FinanceView>("all");
    let trayKind = $state<Kind>("all");
    let detail = $state(false);
    let editing = $state(false);
    let timeframe = $state<Timeframe>("1D");
    let chartMode = $state<ChartMode>("line");
    let scrubPoint = $state<OhlcPoint | null>(null);

    let searchQuery = $state("");
    let searchFocused = $state(false);
    let searchInputEl = $state<HTMLInputElement>();
    let searchTimer = 0;
    let lastTicker: string | null = null;
    let lastTickerAt: number | null = null;

    const listRail = new ScrollRail(10);

    const kind = $derived<Kind>(view === "sentiment" ? "all" : view);

    const active = $derived(finance.activeQuote);
    const activeSymbol = $derived(active.symbol);
    const activePrice = $derived(finance.priceOf(active));
    const activeKnown = $derived(hasPrice(active));
    const activeChart = $derived(finance.chartFor(active.symbol, timeframe));
    const activePinned = $derived(finance.isPinned(active.symbol));

    const washColor = $derived.by(() => {
        if (editing) return "var(--accent)";
        if (view === "sentiment") {
            const s = finance.sentiment.score;
            return s > 55 ? "var(--fin-up)" : s < 45 ? "var(--fin-down)" : "var(--accent)";
        }
        if (activePrice.flat) return "var(--accent)";
        return activePrice.up ? "var(--fin-up)" : "var(--fin-down)";
    });

    const washPos = $derived(
        editing ? { x: "50%", y: "54%" } : detail ? { x: "58%", y: "56%" } : { x: "72%", y: "54%" },
    );

    const sessionText = $derived.by(() => {
        if (active.market === "crypto") return "Open 24/7";
        if (active.open) return "Market open";
        if (active.marketTime > 0) {
            const d = new Date(active.marketTime * 1000);
            const h24 = d.getHours();
            const m = String(d.getMinutes()).padStart(2, "0");
            const h12 = h24 % 12 || 12;
            return `As of ${h12}:${m} ${h24 < 12 ? "am" : "pm"}`;
        }
        return "Closed";
    });

    const assetStats = $derived.by<[string, string][]>(() => {
        const fmt = (v: number) => formatAssetPrice(v, activePrice.currency, active.market);
        const volume = active.volume
            ? new Intl.NumberFormat("en-US", { notation: "compact" }).format(active.volume)
            : "—";
        const stats: [string, string][] = active.stats
            ? [...active.stats]
            : [
                  ["High", fmt(activePrice.high)],
                  ["Low", fmt(activePrice.low)],
                  ["Prev close", fmt(activePrice.prevClose)],
                  ["Volume", volume],
                  ["Market", active.exchange || active.market],
              ];
        return stats;
    });

    const detailStats = $derived.by<[string, string][]>(() => {
        if (scrubPoint) {
            const fmt = (v: number) => formatAssetPrice(v, activePrice.currency, active.market);
            return [
                ["Time", formatScrubTime(scrubPoint.t, timeframe)],
                ["Open", fmt(scrubPoint.o)],
                ["High", fmt(scrubPoint.h)],
                ["Low", fmt(scrubPoint.l)],
                ["Close", fmt(scrubPoint.c)],
            ];
        }
        return assetStats.slice(0, 5);
    });

    const recentQuotes = $derived(
        finance.recent.map((sym) => finance.quotes[sym]).filter((q): q is AssetQuote => Boolean(q)),
    );
    const recentHits = $derived(recentQuotes.filter((q) => isOfKind(q.market, kind)).map((q) => hitOf(q)));
    const recentRows = $derived(
        kind === "all"
            ? []
            : recentQuotes.filter((q) => isOfKind(q.market, kind) && !finance.isPinned(q.symbol)).slice(0, 2),
    );
    const listPins = $derived(finance.pinnedQuotes.filter((q) => isOfKind(q.market, kind)));
    const results = $derived(finance.searchResults.filter((h) => isOfKind(h.market, kind)));

    const showingSearch = $derived(searchQuery.trim().length > 0 || (searchFocused && recentHits.length > 0));

    const trayCards = $derived.by<SearchHit[]>(() => {
        if (searchQuery.trim()) return finance.searchResults.filter((h) => isOfKind(h.market, trayKind)).slice(0, 5);
        const fresh = (q: AssetQuote) => isOfKind(q.market, trayKind) && !finance.isPinned(q.symbol);
        const recent = recentQuotes.filter(fresh).map((q) => hitOf(q));
        const seen = new Set(recent.map((h) => h.symbol));
        const suggested = FIXTURE_QUOTES.filter((q) => fresh(q) && !seen.has(q.symbol)).map((q) => hitOf(q, false));
        return [...recent, ...suggested].slice(0, 5);
    });

    function hitOf(q: AssetQuote, withPrice = true): SearchHit {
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

    function clearSearch() {
        clearTimeout(searchTimer);
        searchQuery = "";
        void finance.search("");
    }

    function setEditing(on: boolean) {
        editing = on;
        detail = false;
        clearSearch();
        finance.extraWatch = on ? FIXTURE_QUOTES.map((q) => q.symbol) : [];
    }

    function changeView(next: FinanceView) {
        view = next;
        detail = false;
        scrubPoint = null;
        clearSearch();
        if (next === "sentiment" || isOfKind(active.market, next)) return;
        const fits = (q: AssetQuote) => isOfKind(q.market, next);
        const first = finance.pinnedQuotes.find(fits) ?? recentQuotes.find(fits);
        if (first) finance.select(first.symbol);
    }

    function mountFinance() {
        untrack(() => finance.mount(hidden));
        return () => {
            holdFocus(false);
            finance.extraWatch = [];
            finance.unmount();
            onfeel?.(null);
        };
    }

    function syncWatch() {
        void finance.watchSymbols;
        void settings.currency;
        finance.syncWatch(hidden);
    }

    function syncChart() {
        const sym = activeSymbol;
        const tf = timeframe;
        scrubPoint = null;
        void finance.loadChart(sym, tf);
    }

    function syncSentiment() {
        if (view !== "sentiment") return;
        void finance.refreshSentiment();
        void finance.refreshNews();
    }

    function syncDominance() {
        if (view === "crypto") void finance.refreshDominance();
    }

    const slowUpdate = $derived(!finance.live && finance.fetchedAt !== null && finance.ageSeconds >= 65);
    const pageMood = $derived(
        financeMood({
            error: finance.error,
            stale: finance.stale,
            fetchedAt: finance.fetchedAt,
            slow: slowUpdate,
            searching: finance.searching,
            view,
            sentimentScore: finance.sentiment.score,
            sentimentReady: finance.sentiment.fetchedAt > 0,
        }),
    );

    function syncMood() {
        const next = pageMood;
        untrack(() => onfeel?.(next));
    }

    function cueTicker(symbol: string) {
        const same = symbol === lastTicker;
        lastTicker = symbol;
        if (finance.stale) return;
        const q = finance.quotes[symbol];
        if (!q || !Number.isFinite(q.price) || !Number.isFinite(q.prevClose) || q.prevClose <= 0) return;
        const pct = ((q.price - q.prevClose) / q.prevClose) * 100;
        const gap = lastTickerAt === null ? null : Date.now() - lastTickerAt;
        const r = REACTIONS.financePick(pct, gap, same);
        if (r) lastTickerAt = Date.now();
        oncue?.(r);
    }

    function selectTicker(symbol: string) {
        finance.select(symbol);
        cueTicker(symbol);
    }

    function pickSearchHit(hit: SearchHit, input?: HTMLInputElement) {
        finance.pickFromSearch(hit);
        cueTicker(hit.symbol);
        clearSearch();
        input?.blur();
    }

    function onSearchInput() {
        clearTimeout(searchTimer);
        const q = searchQuery;
        if (!q.trim()) {
            void finance.search("");
            return;
        }
        searchTimer = window.setTimeout(() => void finance.search(q), 220);
    }

    function onSearchKeyDown(e: KeyboardEvent) {
        const input = e.currentTarget as HTMLInputElement;
        if (e.key === "Escape") {
            e.preventDefault();
            e.stopPropagation();
            if (searchQuery) clearSearch();
            else input.blur();
        } else if (e.key === "Enter" && editing) {
            const first = trayCards[0];
            if (first) finance.togglePin(first.symbol, first);
        } else if (e.key === "Enter") {
            const first = searchQuery.trim() ? results[0] : recentHits[0];
            if (first) pickSearchHit(first, input);
        }
    }

    function onSearchFocus() {
        searchFocused = true;
        holdFocus(true);
    }

    function onSearchBlur() {
        searchFocused = false;
        holdFocus(false);
    }

    function onWindowKeyDown(e: KeyboardEvent) {
        if (e.defaultPrevented) return;
        const tag = (e.target as HTMLElement | null)?.tagName;
        const typing = tag === "INPUT" || tag === "TEXTAREA";
        if (e.key === "/" && !typing && view !== "sentiment" && !detail && !editing) {
            e.preventDefault();
            holdFocus(true);
            searchInputEl?.focus();
        } else if (e.key === "Escape" && !typing) {
            if (editing) {
                e.preventDefault();
                e.stopPropagation();
                setEditing(false);
            } else if (detail) {
                e.preventDefault();
                e.stopPropagation();
                detail = false;
                scrubPoint = null;
            }
        }
    }

    function watchKeys() {
        window.addEventListener("keydown", onWindowKeyDown, true);
        return () => window.removeEventListener("keydown", onWindowKeyDown, true);
    }

    function sparkPath(points: readonly number[], w = 40, h = 17, pad = 2): string {
        if (points.length < 2) return "";
        const min = Math.min(...points);
        const max = Math.max(...points);
        const span = max - min || 1;
        const xs = points.map((_, i) => pad + (i / (points.length - 1)) * (w - pad * 2));
        const ys = points.map((v) => h - pad - ((v - min) / span) * (h - pad * 2));
        let d = `M ${xs[0].toFixed(1)} ${ys[0].toFixed(1)}`;
        for (let i = 1; i < xs.length; i++) {
            const mx = ((xs[i - 1] + xs[i]) / 2).toFixed(1);
            const my = ((ys[i - 1] + ys[i]) / 2).toFixed(1);
            d += ` Q ${xs[i - 1].toFixed(1)} ${ys[i - 1].toFixed(1)} ${mx} ${my}`;
        }
        return `${d} L ${xs[xs.length - 1].toFixed(1)} ${ys[ys.length - 1].toFixed(1)}`;
    }

    function kindOf(hit: SearchHit): string {
        return hit.market === "crypto"
            ? "Crypto"
            : hit.market === "metal"
              ? "Futures"
              : hit.market === "bond"
                ? "Yield"
                : hit.instrumentType === "ETF"
                  ? "ETF"
                  : "Stock";
    }

    function kindLabel(hit: SearchHit): string {
        return hit.exchange ? `${kindOf(hit)} · ${hit.exchange}` : kindOf(hit);
    }

    function hitPriceText(hit: SearchHit): string {
        const q = finance.quotes[hit.symbol];
        if (q) return finance.priceOf(q).formatted;
        if (typeof hit.price === "number") return formatAssetPrice(hit.price, hit.currency ?? "USD", hit.market);
        return "";
    }
</script>

{#snippet row(q: AssetQuote)}
    {@const p = finance.priceOf(q)}
    {@const known = hasPrice(q)}
    {@const sparkTone = p.flat ? "var(--accent)" : p.up ? "var(--fin-up)" : "var(--fin-down)"}
    <button
        type="button"
        class={["row t-row", active.symbol === q.symbol && "on"]}
        aria-current={active.symbol === q.symbol ? "true" : undefined}
        aria-label={known ? undefined : q.symbol}
        onclick={() => selectTicker(q.symbol)}
    >
        <AssetBadge symbol={q.symbol} market={q.market} size={24} />
        <div class="t-id">
            <span class="t-sym">{q.symbol}</span>
            <span class="t-name">{q.name}</span>
        </div>
        <div class="t-spark" aria-hidden="true">
            <svg width="40" height="17" viewBox="0 0 40 17">
                <path
                    d={sparkPath(q.spark)}
                    fill="none"
                    stroke={sparkTone}
                    stroke-width="1.6"
                    stroke-linecap="round"
                    stroke-linejoin="round"
                />
            </svg>
        </div>
        <div class="t-vals">
            {#if known}
                <span class="t-price">{p.formatted}</span>
                <span class={["t-pct", p.up ? "up" : "down"]}>{p.pct}</span>
            {:else}
                <span class="t-price"><Skeleton w="6ch" /></span>
                <span class="t-pct"><Skeleton w="4ch" /></span>
            {/if}
        </div>
    </button>
{/snippet}

<div
    class="fin-root"
    {@attach mountFinance}
    {@attach syncWatch}
    {@attach syncChart}
    {@attach syncSentiment}
    {@attach syncDominance}
    {@attach syncMood}
    {@attach watchKeys}
>
    <Shelf layout="horizon" page="finance" wide compactBottom stale={finance.stale} {onnavigate} {onlook}>
        {#snippet backdrop()}
            <div
                class="fin-atmos"
                style:--wash={washColor}
                style:--wash-x={washPos.x}
                style:--wash-y={washPos.y}
                aria-hidden="true"
            ></div>
        {/snippet}

        {#snippet body()}
            <div class={["stage", finance.stale && "is-stale"]}>
                {#if editing}
                    <MarketCustomizer
                        items={finance.pinnedQuotes}
                        onreorder={(from, to) => finance.reorder(from, to)}
                        onunpin={(sym) => finance.unpin(sym)}
                    />
                    <section class="carved tray" aria-label="Pin markets">
                        <div class="tray-top">
                            <Search
                                placeholder="Search to pin stocks or crypto…"
                                label="Search to pin stocks or crypto"
                                bind:value={searchQuery}
                                onfocus={onSearchFocus}
                                onblur={onSearchBlur}
                                oninput={onSearchInput}
                                onkeydown={onSearchKeyDown}
                            />
                            <Segmented
                                size="xs"
                                label="Market kind"
                                items={KINDS}
                                value={trayKind}
                                onchange={(k) => (trayKind = k)}
                            />
                        </div>
                        <div class="tray-cards">
                            {#each trayCards as hit (hit.symbol)}
                                {@const pinned = finance.isPinned(hit.symbol)}
                                <div class="tray-card">
                                    <div class="tc-top">
                                        <AssetBadge symbol={hit.symbol} market={hit.market} size={18} />
                                        <span>{hit.symbol}</span>
                                    </div>
                                    <div class="tc-nm">
                                        {searchQuery.trim() ? `${hit.name} · ${kindOf(hit)}` : hit.name}
                                    </div>
                                    <div class="tc-foot">
                                        <span class="tc-p">{hitPriceText(hit)}</span>
                                        <Button
                                            size="chip"
                                            selected={pinned}
                                            aria-pressed={pinned}
                                            aria-label={pinned ? `Unpin ${hit.symbol}` : `Pin ${hit.symbol}`}
                                            onpointerdown={(e) => e.preventDefault()}
                                            onclick={() => finance.togglePin(hit.symbol, hit)}
                                        >
                                            <Icon name={pinned ? "pinFill" : "pinLine"} size={12} />
                                            {#if !pinned}<span>Pin</span>{/if}
                                        </Button>
                                    </div>
                                </div>
                            {:else}
                                {#if finance.searching}
                                    {#each { length: 3 } as _, i (i)}
                                        <div class="tray-card" role="status" aria-label="Loading results">
                                            <div class="tc-top">
                                                <Skeleton w={18} h={18} r={999} />
                                                <Skeleton w="5ch" />
                                            </div>
                                            <div class="tc-nm"><Skeleton w="80%" /></div>
                                        </div>
                                    {/each}
                                {:else}
                                    <p class="tray-empty">{searchQuery.trim() ? "No matches" : ""}</p>
                                {/if}
                            {/each}
                        </div>
                    </section>
                {:else if view === "sentiment"}
                    <SentimentView
                        gaugePending={finance.sentimentPending}
                        newsPending={finance.newsPending}
                        headlines={finance.headlines}
                        sentiment={finance.sentiment}
                        nowMs={finance.nowMs}
                        onopen={(id) => void finance.openHeadline(id)}
                    />
                {:else if detail}
                    <div class="carved detail-wrap stale-dim">
                        <div class="detail-top">
                            <div class="detail-id">
                                <Button
                                    variant="control"
                                    size={30}
                                    aria-label="Back to watchlist"
                                    onclick={() => {
                                        detail = false;
                                        scrubPoint = null;
                                    }}
                                >
                                    <Icon name="back" size={15} />
                                </Button>
                                <AssetBadge symbol={active.symbol} market={active.market} size={30} />
                                <div class="fh-left">
                                    <div class="fh-title-row">
                                        <span class="fh-sym">{active.symbol}</span>
                                        <span class="detail-name">{active.name}</span>
                                    </div>
                                    {#if !finance.stale}
                                        <div class="fh-sub muted">
                                            {#if active.exchange}
                                                <span>{active.exchange}</span>
                                                <span>·</span>
                                            {/if}
                                            {#if activeKnown}<span>{sessionText}</span>{:else}<Skeleton w="6em" />{/if}
                                            {#if active.delayed}
                                                <span class="fh-tag">Delayed</span>
                                            {/if}
                                        </div>
                                    {/if}
                                </div>
                            </div>
                            <div class="detail-price-col">
                                {#if activeKnown}
                                    <FlipPrice
                                        value={activePrice.formatted}
                                        numeric={activePrice.price}
                                        size={30}
                                        weight={460}
                                        animate={!finance.stale}
                                    />
                                    <span class={["delta-pill", activePrice.up ? "up" : "down"]}>
                                        {activePrice.delta} ({activePrice.pct})
                                    </span>
                                {:else}
                                    <Skeleton w="7ch" h={30} />
                                    <Skeleton w="9ch" h={22} r={999} />
                                {/if}
                                <Button
                                    size={28}
                                    selected={activePinned}
                                    aria-pressed={activePinned}
                                    aria-label={activePinned ? `Unpin ${active.symbol}` : `Pin ${active.symbol}`}
                                    onclick={() => finance.togglePin(active.symbol)}
                                >
                                    <Icon name={activePinned ? "pinFill" : "pinLine"} size={14} />
                                </Button>
                            </div>
                        </div>

                        <div class="detail-tools">
                            <Segmented
                                size="xs"
                                label="Detail timeframe"
                                items={FULL_TIMEFRAMES.map((tf) => ({ id: tf, label: tf }))}
                                value={timeframe}
                                onchange={(tf) => (timeframe = tf)}
                            />
                            <Segmented
                                items={CHART_MODES}
                                value={chartMode}
                                label="Chart mode"
                                size="xs"
                                onchange={(m) => {
                                    chartMode = m;
                                    scrubPoint = null;
                                }}
                            />
                        </div>

                        <div class="detail-chart">
                            {#if finance.chartPending(active.symbol, timeframe)}
                                <Skeleton w={656} h={138} r={12} />
                            {:else}
                                <MarketChart
                                    candles={activeChart.candles}
                                    prevClose={activePrice.prevClose}
                                    market={active.market}
                                    {timeframe}
                                    mode={chartMode}
                                    width={656}
                                    height={138}
                                    stale={finance.stale}
                                    liveGuide
                                    label="{active.symbol} {timeframe} price chart"
                                    onscrub={(pt) => (scrubPoint = pt)}
                                />
                            {/if}
                        </div>

                        <div class="stats-5">
                            {#each detailStats as [k, v] (k)}
                                <div class={["stat-cell", scrubPoint && "scrub"]}>
                                    <span class="stat-k">{k}</span>
                                    <span class="stat-v">
                                        {#if activeKnown}{v}{:else}<Skeleton w="5ch" />{/if}
                                    </span>
                                </div>
                            {/each}
                        </div>
                    </div>
                {:else}
                    <div class="split">
                        <div class="list-panel">
                            <div class="mb-2 flex flex-none">
                                <Search
                                    bind:input={searchInputEl}
                                    placeholder={SEARCH_LABEL[kind]}
                                    label={SEARCH_LABEL[kind].slice(0, -1)}
                                    bind:value={searchQuery}
                                    onfocus={onSearchFocus}
                                    onblur={onSearchBlur}
                                    oninput={onSearchInput}
                                    onkeydown={onSearchKeyDown}
                                >
                                    {#snippet trailing()}
                                        {#if searchQuery}
                                            <button
                                                type="button"
                                                class="ls-clear"
                                                aria-label="Clear search"
                                                onpointerdown={(e) => e.preventDefault()}
                                                onclick={clearSearch}
                                            >
                                                <Icon name="close" size={12} />
                                            </button>
                                        {:else}
                                            <kbd class="ml-auto" aria-hidden="true">{searchFocused ? "Esc" : "/"}</kbd>
                                        {/if}
                                    {/snippet}
                                </Search>
                            </div>

                            {#if showingSearch}
                                {@const list = searchQuery.trim() ? results : recentHits}
                                {@const isRecent = !searchQuery.trim()}
                                <div class="list-scroll-wrap">
                                    <div class="list-col">
                                        <div class="res-sec">
                                            {#if isRecent}
                                                <Icon name="history" size={11} />
                                                <span>Recent</span>
                                            {:else}
                                                <span>Results</span>
                                            {/if}
                                        </div>
                                        {#if finance.searching && list.length === 0}
                                            <div role="status" aria-label="Loading results">
                                                {#each { length: 4 } as _, i (i)}
                                                    <div class="row res-row">
                                                        <div class="res-main">
                                                            <Skeleton w={24} h={24} r={999} />
                                                            <div class="t-id">
                                                                <span class="t-sym"><Skeleton w="4ch" /></span>
                                                                <span class="res-kind"><Skeleton w="10ch" /></span>
                                                            </div>
                                                            <span class="res-p"><Skeleton w="6ch" /></span>
                                                        </div>
                                                    </div>
                                                {/each}
                                            </div>
                                        {/if}
                                        {#each list as hit (hit.symbol)}
                                            {@const pinned = finance.isPinned(hit.symbol)}
                                            <div class={["row res-row", active.symbol === hit.symbol && "on"]}>
                                                <button
                                                    type="button"
                                                    class="res-main"
                                                    onpointerdown={(e) => e.preventDefault()}
                                                    onclick={() => pickSearchHit(hit, searchInputEl)}
                                                >
                                                    <AssetBadge symbol={hit.symbol} market={hit.market} size={24} />
                                                    <div class="t-id">
                                                        <span class="t-sym">{hit.symbol}</span>
                                                        <span class="res-kind">{hit.name} · {kindLabel(hit)}</span>
                                                    </div>
                                                    <span class="res-p">{hitPriceText(hit)}</span>
                                                </button>
                                                <Button
                                                    size={28}
                                                    selected={pinned}
                                                    aria-pressed={pinned}
                                                    aria-label={pinned ? `Unpin ${hit.symbol}` : `Pin ${hit.symbol}`}
                                                    onpointerdown={(e) => e.preventDefault()}
                                                    onclick={() => finance.togglePin(hit.symbol, hit)}
                                                >
                                                    <Icon name={pinned ? "pinFill" : "pinLine"} size={14} />
                                                </Button>
                                            </div>
                                        {/each}
                                    </div>
                                </div>
                            {:else}
                                <div class={["list-scroll-wrap", listRail.hasMore && "has-more"]}>
                                    <div
                                        class="list-col stale-dim"
                                        onscroll={listRail.onScroll}
                                        {@attach listRail.attach}
                                    >
                                        {#if recentRows.length > 0}
                                            <div class="list-sec">
                                                <Icon name="history" size={11} />
                                                <span>Recent</span>
                                            </div>
                                            {#each recentRows as q (q.symbol)}
                                                {@render row(q)}
                                            {/each}
                                        {/if}
                                        {#if kind !== "all"}
                                            <div class={["list-sec", recentRows.length > 0 && "spaced"]}>
                                                Pinned {kind}
                                            </div>
                                        {/if}
                                        {#each listPins as q (q.symbol)}
                                            {@render row(q)}
                                        {/each}
                                    </div>
                                    {#if listRail.thumbHeight > 0}
                                        <div class="scroll-rail" aria-hidden="true">
                                            <div
                                                class={["scroll-thumb", listRail.scrolling && "active"]}
                                                style:height="{listRail.thumbHeight}px"
                                                style:transform="translateY({listRail.thumbTop}px)"
                                            ></div>
                                        </div>
                                    {/if}
                                </div>
                            {/if}
                        </div>

                        <section
                            class="carved focus-pane stale-dim"
                            aria-label="{active.symbol} overview"
                            role={activeKnown ? undefined : "status"}
                            aria-busy={activeKnown ? undefined : "true"}
                        >
                            <div>
                                <div class="focus-head">
                                    <div class="fh-id-wrap">
                                        <AssetBadge symbol={active.symbol} market={active.market} size={30} />
                                        <div class="fh-left">
                                            <div class="fh-title-row">
                                                <span class="fh-sym">{active.symbol}</span>
                                                {#if active.exchange}
                                                    <span class="fh-ex">{active.exchange}</span>
                                                {/if}
                                            </div>
                                            <div class="fh-sub">
                                                <span class="truncate">{active.name}</span>
                                                {#if !finance.stale}
                                                    <span class="muted">·</span>
                                                    {#if activeKnown}
                                                        <span class="muted">{sessionText}</span>
                                                    {:else}
                                                        <Skeleton w="6em" />
                                                    {/if}
                                                    {#if active.delayed}
                                                        <span class="fh-tag">Delayed</span>
                                                    {/if}
                                                {/if}
                                            </div>
                                        </div>
                                    </div>
                                    <div class="fh-right">
                                        {#if activeKnown}
                                            <FlipPrice
                                                value={activePrice.formatted}
                                                numeric={activePrice.price}
                                                size={26}
                                                weight={460}
                                                animate={!finance.stale}
                                            />
                                            <div class="fh-delta-row">
                                                <span class={["delta-pill", activePrice.up ? "up" : "down"]}>
                                                    {activePrice.delta} ({activePrice.pct})
                                                </span>
                                            </div>
                                        {:else}
                                            <Skeleton w="7ch" h={26} />
                                            <div class="fh-delta-row"><Skeleton w="9ch" h={22} r={999} /></div>
                                        {/if}
                                    </div>
                                </div>

                                <div class="focus-bar">
                                    <Segmented
                                        size="xs"
                                        label="Focus timeframe"
                                        items={FOCUS_TIMEFRAMES.map((tf) => ({ id: tf, label: tf }))}
                                        value={timeframe}
                                        onchange={(tf) => (timeframe = tf)}
                                    />
                                    <button
                                        type="button"
                                        class="expand-pill"
                                        onclick={() => {
                                            detail = true;
                                            scrubPoint = null;
                                        }}
                                    >
                                        <Icon name="expand" size={12} />
                                        <span>Full chart</span>
                                    </button>
                                </div>
                            </div>

                            <div class="focus-chart">
                                {#if finance.chartPending(active.symbol, timeframe)}
                                    <Skeleton w={376} h={122} r={12} />
                                {:else}
                                    <MarketChart
                                        candles={activeChart.candles}
                                        prevClose={activePrice.prevClose}
                                        market={active.market}
                                        {timeframe}
                                        mode="line"
                                        width={376}
                                        height={122}
                                        stale={finance.stale}
                                        label="{active.symbol} {timeframe} chart"
                                    />
                                {/if}
                            </div>

                            <div class="stats-strip">
                                {#each assetStats.slice(0, 4) as [k, v] (k)}
                                    <div class="stat-cell">
                                        <span class="stat-k">{k}</span>
                                        <span class="stat-v">
                                            {#if activeKnown}{v}{:else}<Skeleton w="5ch" />{/if}
                                        </span>
                                    </div>
                                {/each}
                            </div>
                        </section>
                    </div>
                {/if}
            </div>
        {/snippet}

        {#snippet bottom()}
            <div class="f-dock">
                {#if editing}
                    <div class="f-dock-l"></div>
                    <div class="f-dock-c">
                        <span class="edit-hint">Drag to reorder · <kbd>Esc</kbd> cancels</span>
                    </div>
                    <div class="f-dock-r">
                        <Button variant="control" size="sm" selected onclick={() => setEditing(false)}>
                            <span class="done-icon"><Icon name="check" size={14} /></span>
                            <span>Done</span>
                        </Button>
                    </div>
                {:else}
                    <div class="f-dock-l">
                        <Segmented items={VIEWS} value={view} label="Finance view" size="sm" onchange={changeView} />
                    </div>
                    <div class="f-dock-c">
                        {#if finance.stale}
                            <span class="dock-card stale">
                                {#if finance.error === "offline"}
                                    <Icon name="wifiOff" size={13} />
                                {:else}
                                    <span class="live-dot" aria-hidden="true"></span>
                                {/if}
                                <span>
                                    {formatAge(finance.ageSeconds)} · {finance.error === "offline"
                                        ? "Offline"
                                        : "Unavailable"}
                                </span>
                                <button type="button" class="stale-retry" onclick={() => void finance.retry()}>
                                    <Icon name="retry" size={12} />
                                    <span>Try again</span>
                                </button>
                            </span>
                        {:else if view === "sentiment"}
                            <span class="dock-card">
                                {finance.sentiment.fetchedAt > 0
                                    ? `${formatAge((finance.nowMs - finance.sentiment.fetchedAt) / 1000)} · `
                                    : ""}Tone by Wisp
                            </span>
                        {:else if finance.quotesPending}
                            <span class="dock-card"><Skeleton w="5em" /></span>
                        {:else}
                            <span class="dock-card">
                                <span class={["live-dot", finance.live && "on"]} aria-hidden="true"></span>
                                <span>{finance.live ? "Live" : formatAge(finance.ageSeconds)}</span>
                                {#if view === "crypto" && finance.dominance !== null}
                                    <span class="dock-sep" aria-hidden="true"></span>
                                    <span class="dock-meta">BTC Dom <b>{finance.dominance.toFixed(1)}%</b></span>
                                {/if}
                            </span>
                        {/if}
                    </div>
                    <div class="f-dock-r">
                        <Button variant="control" size="sm" onclick={() => setEditing(true)}>
                            <Icon name="reorder" size={14} />
                            <span>Edit</span>
                        </Button>
                    </div>
                {/if}
            </div>
        {/snippet}
    </Shelf>
</div>

<style>
    .fin-root {
        width: 100%;
    }

    .fin-atmos {
        position: absolute;
        inset: 0;
        z-index: -1;
        pointer-events: none;
        border-radius: inherit;
        background:
            radial-gradient(
                58% 66% at var(--wash-x, 72%) var(--wash-y, 54%),
                color-mix(in oklab, var(--wash, var(--fin-up)) 13%, transparent),
                transparent 72%
            ),
            radial-gradient(44% 52% at 24% 88%, color-mix(in oklab, var(--accent) 6.5%, transparent), transparent 74%);
        mask-image: linear-gradient(to bottom, transparent 44px, black 128px);
    }

    @media (prefers-color-scheme: light) {
        .fin-atmos {
            background:
                radial-gradient(
                    58% 66% at var(--wash-x, 72%) var(--wash-y, 54%),
                    color-mix(in oklab, var(--wash, var(--fin-up)) 10%, transparent),
                    transparent 72%
                ),
                radial-gradient(
                    44% 52% at 24% 88%,
                    color-mix(in oklab, var(--accent) 6.5%, transparent),
                    transparent 74%
                );
        }
    }

    .stage {
        position: relative;
        width: 688px;
        height: 292px;
        margin: 8px auto 0;
        display: flex;
        flex-direction: column;
        justify-content: space-between;
    }

    .is-stale .stale-dim {
        opacity: 0.55;
    }

    .split {
        flex: 1;
        min-height: 0;
        display: grid;
        grid-template-columns: 274px minmax(0, 1fr);
        gap: 12px;
    }

    .list-panel {
        position: relative;
        display: flex;
        flex-direction: column;
        min-height: 0;
        height: 292px;
    }

    .ls-clear {
        width: 20px;
        height: 20px;
        border-radius: 999px;
        display: grid;
        place-items: center;
        color: var(--ink-muted);
        cursor: pointer;
    }

    .list-scroll-wrap {
        position: relative;
        flex: 1;
        min-height: 0;
        overflow: hidden;
    }

    .list-col {
        height: 100%;
        overflow-y: auto;
        scrollbar-width: none;
        display: flex;
        flex-direction: column;
        gap: 4px;
        padding-right: 8px;
    }

    .list-col::-webkit-scrollbar {
        display: none;
    }

    .list-scroll-wrap.has-more .list-col {
        mask-image: linear-gradient(to bottom, black 0%, black 80%, transparent 100%);
    }

    .scroll-rail {
        position: absolute;
        top: 4px;
        right: 0;
        bottom: 6px;
        width: 3px;
        border-radius: 999px;
        background: color-mix(in oklab, var(--ink) 6%, transparent);
        pointer-events: none;
    }

    .scroll-thumb {
        width: 100%;
        border-radius: 999px;
        background: color-mix(in oklab, var(--ink-muted) 48%, transparent);
        transition: background-color 180ms var(--ease-fold);
    }

    .scroll-thumb.active {
        background: color-mix(in oklab, var(--accent) 55%, var(--ink-muted));
    }

    .t-row {
        display: grid;
        grid-template-columns: 24px minmax(0, 1fr) 40px auto;
        align-items: center;
        gap: 8px;
        height: 41px;
        flex: none;
        padding: 0 9px;
        background: transparent;
        text-align: left;
        cursor: pointer;
    }

    @media (hover: hover) {
        .t-row:not(.on):hover {
            background: var(--row-hover);
        }
    }

    .t-row.on {
        background: color-mix(in oklab, var(--accent) 7.5%, var(--card-hi));
        box-shadow:
            inset 0 1px 0 color-mix(in oklab, var(--accent) 26%, var(--card-rim)),
            inset 0 0 0 1px color-mix(in oklab, var(--accent) 20%, var(--card-edge));
    }

    .t-id {
        min-width: 0;
        display: flex;
        flex-direction: column;
        gap: 2.5px;
    }

    .t-sym {
        font: 550 13px/1 var(--font-display);
        color: var(--ink);
        letter-spacing: -0.01em;
    }

    .t-name {
        font: 400 11.5px/1.1 var(--font-sans);
        color: var(--ink-muted);
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
    }

    .t-spark {
        display: flex;
        align-items: center;
        justify-content: center;
    }

    .t-vals {
        display: flex;
        flex-direction: column;
        align-items: flex-end;
        gap: 2.5px;
    }

    .t-price {
        font: 500 13px/1 var(--font-display);
        font-variant-numeric: tabular-nums;
        color: var(--ink);
    }

    .t-pct {
        font: 500 12.5px/1 var(--font-display);
        font-variant-numeric: tabular-nums;
    }

    .up {
        color: var(--fin-up);
    }

    .down {
        color: var(--fin-down);
    }

    .list-sec {
        display: flex;
        align-items: center;
        gap: 5px;
        flex: none;
        padding: 2px 4px 1px;
        font: 500 10px/1 var(--font-display);
        letter-spacing: 0.03em;
        text-transform: uppercase;
        color: var(--ink-muted);
        opacity: 0.85;
    }

    .list-sec.spaced {
        margin-top: 4px;
    }

    .tray {
        height: 134px;
        padding: 10px 12px;
        display: flex;
        flex-direction: column;
        gap: 8px;
    }

    .tray-top {
        display: flex;
        align-items: center;
        gap: 10px;
    }

    .tray-cards {
        display: grid;
        grid-template-columns: repeat(5, minmax(0, 1fr));
        gap: 8px;
    }

    .tray-card {
        min-width: 0;
        padding: 8px 9px;
        border-radius: 13px;
        corner-shape: superellipse(1.3);
        background: color-mix(in oklab, var(--ink) 3.4%, transparent);
        box-shadow: inset 0 0 0 1px var(--card-edge);
        display: flex;
        flex-direction: column;
        gap: 4px;
    }

    @media (prefers-color-scheme: light) {
        .tray-card {
            background: color-mix(in oklab, white 48%, transparent);
        }
    }

    .tc-top {
        display: flex;
        align-items: center;
        gap: 6px;
        font: 550 12px/1 var(--font-display);
        color: var(--ink);
    }

    .tc-nm {
        font: 400 11.5px/1.1 var(--font-sans);
        color: var(--ink-muted);
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
    }

    .tc-foot {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 4px;
        margin-top: 2px;
    }

    .tc-p {
        min-width: 0;
        overflow: hidden;
        text-overflow: ellipsis;
        font: 500 11.5px/1 var(--font-display);
        font-variant-numeric: tabular-nums;
        color: var(--ink-soft);
    }

    .tray-empty {
        grid-column: 1 / -1;
        padding: 18px 2px;
        font: 400 12px/1 var(--font-sans);
        color: var(--ink-muted);
    }

    .res-sec {
        display: inline-flex;
        align-items: center;
        gap: 5px;
        padding: 4px 9px 2px;
        font: 500 11.5px/1 var(--font-display);
        color: var(--ink-muted);
    }

    .res-row {
        display: grid;
        grid-template-columns: minmax(0, 1fr) 28px;
        align-items: center;
        gap: 6px;
        height: 41px;
        flex: none;
        padding: 0 6px 0 9px;
    }

    .res-row.on {
        background: color-mix(in oklab, var(--accent) 7.5%, var(--card-hi));
    }

    .res-main {
        display: grid;
        grid-template-columns: 24px minmax(0, 1fr) auto;
        align-items: center;
        gap: 8px;
        min-width: 0;
        text-align: left;
        cursor: pointer;
    }

    .res-kind {
        font: 400 11.5px/1.1 var(--font-sans);
        color: var(--ink-muted);
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
    }

    .res-p {
        font: 500 12.5px/1 var(--font-display);
        font-variant-numeric: tabular-nums;
        color: var(--ink-soft);
    }

    .focus-pane {
        padding: 13px 15px 12px;
        display: flex;
        flex-direction: column;
        justify-content: space-between;
        position: relative;
        overflow: hidden;
    }

    .focus-head {
        display: flex;
        align-items: flex-start;
        justify-content: space-between;
        gap: 10px;
    }

    .fh-id-wrap {
        display: flex;
        align-items: center;
        gap: 10px;
        min-width: 0;
    }

    .fh-left {
        min-width: 0;
        display: flex;
        flex-direction: column;
        gap: 4px;
    }

    .fh-title-row {
        display: flex;
        align-items: center;
        gap: 7px;
    }

    .fh-sym {
        font: 600 17.5px/1 var(--font-display);
        letter-spacing: -0.015em;
        color: var(--ink);
    }

    .fh-ex {
        font: 500 11.5px/1 var(--font-sans);
        color: var(--ink-muted);
        padding: 3px 6.5px;
        border-radius: 999px;
        background: color-mix(in oklab, var(--ink) 5.5%, transparent);
    }

    .fh-tag {
        font: 500 11.5px/1 var(--font-sans);
        color: var(--ink-muted);
        padding: 2px 7px;
        border-radius: 999px;
        box-shadow: inset 0 0 0 1px var(--card-edge);
    }

    .fh-sub {
        font: 400 11.5px/1.2 var(--font-sans);
        color: var(--ink-soft);
        display: flex;
        align-items: center;
        gap: 5px;
        white-space: nowrap;
        min-width: 0;
    }

    .muted {
        color: var(--ink-muted);
    }

    .fh-right {
        display: flex;
        flex-direction: column;
        align-items: flex-end;
        gap: 5px;
        flex: none;
    }

    .fh-delta-row {
        display: flex;
        align-items: center;
        gap: 6px;
    }

    .delta-pill {
        display: inline-flex;
        align-items: center;
        gap: 3px;
        padding: 4px 9px;
        border-radius: 999px;
        font: 500 12px/1 var(--font-display);
        font-variant-numeric: tabular-nums;
        letter-spacing: -0.01em;
        white-space: nowrap;
    }

    .delta-pill.up {
        background: var(--fin-up-bg);
        color: var(--fin-up);
    }

    .delta-pill.down {
        background: var(--fin-down-bg);
        color: var(--fin-down);
    }

    .focus-bar {
        display: flex;
        align-items: center;
        justify-content: space-between;
        margin-top: 9px;
    }

    .expand-pill {
        display: inline-flex;
        align-items: center;
        gap: 4px;
        height: 24px;
        padding: 0 9px;
        border-radius: 999px;
        font: 500 11.5px/1 var(--font-display);
        color: var(--ink-muted);
        background: color-mix(in oklab, var(--ink) 5%, transparent);
        cursor: pointer;
    }

    @media (hover: hover) {
        .expand-pill:hover {
            color: var(--ink);
            background: var(--row-hover);
        }
    }

    .focus-chart {
        margin: 4px -2px 0;
    }

    .stats-strip {
        display: grid;
        grid-template-columns: repeat(4, 1fr);
        gap: 8px;
        padding-top: 9px;
        border-top: 1px solid var(--card-edge);
    }

    .stat-cell {
        display: flex;
        flex-direction: column;
        gap: 3px;
    }

    .stat-k {
        font: 400 11.5px/1 var(--font-sans);
        color: var(--ink-muted);
    }

    .stat-v {
        font: 500 12.5px/1 var(--font-display);
        font-variant-numeric: tabular-nums;
        color: var(--ink);
    }

    .detail-wrap {
        flex: 1;
        display: flex;
        flex-direction: column;
        justify-content: space-between;
        padding: 13px 16px 12px;
    }

    .detail-top {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 14px;
    }

    .detail-id {
        display: flex;
        align-items: center;
        gap: 10px;
    }

    .detail-name {
        font: 400 12.5px/1 var(--font-sans);
        color: var(--ink-muted);
    }

    .detail-price-col {
        display: flex;
        align-items: center;
        gap: 9px;
    }

    .detail-tools {
        display: flex;
        align-items: center;
        justify-content: space-between;
        margin-top: 9px;
    }

    .detail-chart {
        margin: 6px -4px 0;
    }

    .stats-5 {
        display: grid;
        grid-template-columns: repeat(5, 1fr);
        gap: 10px;
        padding-top: 10px;
        border-top: 1px solid var(--card-edge);
    }

    .stats-5 .stat-cell.scrub .stat-k {
        color: var(--ink-soft);
    }

    .f-dock {
        position: relative;
        height: 36px;
        display: grid;
        grid-template-columns: auto minmax(0, 1fr) auto;
        align-items: center;
        gap: 10px;
    }

    .f-dock-l {
        display: flex;
        align-items: center;
        justify-self: start;
        gap: 8px;
    }

    .f-dock-c {
        display: flex;
        align-items: center;
        justify-self: center;
        gap: 8px;
    }

    .f-dock-r {
        display: flex;
        align-items: center;
        justify-self: end;
        gap: 8px;
    }

    .edit-hint {
        display: inline-flex;
        align-items: center;
        gap: 6px;
        font: 400 12px/1 var(--font-sans);
        color: var(--ink-muted);
        white-space: nowrap;
    }

    .dock-sep {
        width: 1px;
        height: 11px;
        background: var(--glass-edge);
    }

    .dock-meta {
        font: 400 12px/1 var(--font-sans);
        color: var(--ink-muted);
        white-space: nowrap;
    }

    .dock-meta b {
        font-family: var(--font-display);
        font-weight: 550;
        color: var(--ink-soft);
        font-variant-numeric: tabular-nums;
    }

    .live-dot {
        width: 6px;
        height: 6px;
        border-radius: 999px;
        background: var(--ink-muted);
        flex: none;
    }

    .live-dot.on {
        background: var(--accent);
        box-shadow: 0 0 8px color-mix(in oklab, var(--accent) 65%, transparent);
    }

    .dock-card {
        display: inline-flex;
        align-items: center;
        gap: 8px;
        height: 30px;
        padding: 0 14px 0 12px;
        border-radius: 999px;
        background: color-mix(in oklab, var(--ink) 6.5%, transparent);
        box-shadow: inset 0 0 0 1px var(--glass-edge);
        font: 400 12.5px/1 var(--font-sans);
        color: var(--ink-soft);
        white-space: nowrap;
    }

    .dock-card.stale {
        padding-right: 8px;
    }

    .stale-retry {
        height: 24px;
        min-width: 28px;
        padding: 0 10px;
        border-radius: 999px;
        background: var(--item);
        color: var(--ink);
        font: 500 12px/1 var(--font-display);
        display: inline-flex;
        align-items: center;
        gap: 4px;
        cursor: pointer;
    }

    @media (hover: hover) {
        .stale-retry:hover :global(svg) {
            color: var(--accent);
        }
    }

    .done-icon {
        display: inline-flex;
        color: var(--accent);
    }

    @media (prefers-reduced-motion: reduce) {
        .scroll-thumb {
            transition-duration: 1ms;
        }
    }

    :global(:root[data-calm="true"]) .scroll-thumb {
        transition-duration: 1ms;
    }
</style>
