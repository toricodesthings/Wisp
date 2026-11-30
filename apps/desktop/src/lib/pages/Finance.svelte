<script lang="ts">
    import type { Page } from "../island/Shelf.svelte";
    import Shelf from "../island/Shelf.svelte";
    import type { EmotionName } from "../mascot/rig.ts";
    import { finance } from "../modules/finance.svelte.ts";
    import {
        FOCUS_TIMEFRAMES,
        formatAge,
        formatAssetPrice,
        formatScrubTime,
        FULL_TIMEFRAMES,
        type AssetQuote,
        type ChartMode,
        type FinanceView,
        type OhlcPoint,
        type SearchHit,
        type Timeframe,
    } from "../modules/finance.ts";
    import { holdFocus } from "../platform/window.ts";
    import { settings } from "../settings.svelte.ts";
    import Icon from "../ui/Icon.svelte";
    import Button from "../ui/primitives/Button.svelte";
    import Segmented from "../ui/primitives/Segmented.svelte";
    import AssetBadge from "../ui/finance/AssetBadge.svelte";
    import FlipPrice from "../ui/finance/FlipPrice.svelte";
    import MarketChart from "../ui/finance/MarketChart.svelte";
    import MarketCustomizer from "../ui/finance/MarketCustomizer.svelte";
    import SentimentView from "../ui/finance/SentimentView.svelte";

    type Props = {
        onnavigate: (page: Page) => void;
        onlook?: (x: number | null, y?: number) => void;
        onfeel?: (emotion: EmotionName | null) => void;
        hidden?: boolean;
    };
    let { onnavigate, onlook, onfeel, hidden = false }: Props = $props();

    const VIEWS: readonly { id: FinanceView; label: string }[] = [
        { id: "markets", label: "Markets" },
        { id: "sentiment", label: "Sentiment" },
    ];
    const CHART_MODES: readonly { id: ChartMode; label: string; icon: "lineChart" | "candle" }[] = [
        { id: "line", label: "Line", icon: "lineChart" },
        { id: "candle", label: "Candles", icon: "candle" },
    ];

    let view = $state<FinanceView>("markets");
    let detail = $state(false);
    let editing = $state(false);
    let timeframe = $state<Timeframe>("1D");
    let chartMode = $state<ChartMode>("line");
    let scrubPoint = $state<OhlcPoint | null>(null);

    let searchQuery = $state("");
    let searchFocused = $state(false);
    let searchInputEl = $state<HTMLInputElement>();
    let searchTimer = 0;

    let listEl = $state<HTMLDivElement>();
    let hasMore = $state(false);
    let thumbTop = $state(0);
    let thumbHeight = $state(0);
    let listScrolling = $state(false);
    let listScrollTimer = 0;

    const active = $derived(finance.activeQuote);
    const activePrice = $derived(finance.priceOf(active));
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
        const base = active.stats ? active.stats.map(([k, v]) => [k, v] as [string, string]) : [];
        if (active.symbol === "BTC") {
            const dom = `${finance.dominance.toFixed(1)}%`;
            const idx = base.findIndex(([k]) => k === "Dominance");
            if (idx >= 0) base[idx] = ["Dominance", dom];
            else base.push(["Dominance", dom]);
        }
        if (base.length >= 4) return base;
        const candles = activeChart.candles;
        const hi = candles.length > 0 ? Math.max(...candles.map((c) => c.h)) : active.price;
        const lo = candles.length > 0 ? Math.min(...candles.map((c) => c.l)) : active.price;
        const openVal = candles[0]?.o ?? active.prevClose;
        const fmt = (v: number) => formatAssetPrice(v, activePrice.currency, active.market);
        return [
            ["Open", fmt(openVal)],
            ["High", fmt(hi)],
            ["Low", fmt(lo)],
            ["Prev", fmt(activePrice.prevClose)],
            ["Market", active.exchange || active.market],
        ];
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

    const recentHits = $derived.by<SearchHit[]>(() =>
        finance.recent
            .map((sym) => finance.quotes[sym])
            .filter((q): q is AssetQuote => Boolean(q))
            .map((q) => ({
                symbol: q.symbol,
                yahooSymbol: q.yahooSymbol,
                name: q.name,
                market: q.market,
                exchange: q.exchange,
                instrumentType: q.instrumentType,
                price: q.price,
                currency: q.currency,
            })),
    );

    const showingSearch = $derived(searchQuery.trim().length > 0 || (searchFocused && recentHits.length > 0));

    function mountFinance() {
        finance.mount(hidden);
        return () => {
            holdFocus(false);
            finance.unmount();
        };
    }

    function syncWatch() {
        void finance.watchSymbols;
        void settings.currency;
        finance.syncWatch(hidden);
    }

    function syncChart() {
        const sym = active.symbol;
        const tf = timeframe;
        scrubPoint = null;
        void finance.loadChart(sym, tf);
    }

    function syncSentiment() {
        if (view !== "sentiment") return;
        void finance.refreshSentiment();
        void finance.refreshNews();
    }

    function syncMood() {
        if (finance.stale) {
            onfeel?.(finance.error === "offline" ? "confused" : "thinking");
        } else {
            onfeel?.(null);
        }
        return () => onfeel?.(null);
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
        if (e.key === "Escape") {
            e.preventDefault();
            e.stopPropagation();
            if (searchQuery) {
                searchQuery = "";
                void finance.search("");
            } else {
                searchInputEl?.blur();
            }
        } else if (e.key === "Enter") {
            const first = searchQuery.trim() ? finance.searchResults[0] : recentHits[0];
            if (first) {
                finance.pickFromSearch(first);
                searchQuery = "";
                searchInputEl?.blur();
            }
        }
    }

    function onWindowKeyDown(e: KeyboardEvent) {
        const tag = (e.target as HTMLElement | null)?.tagName;
        const typing = tag === "INPUT" || tag === "TEXTAREA";
        if (e.key === "/" && !typing && view === "markets" && !detail && !editing) {
            e.preventDefault();
            holdFocus(true);
            searchInputEl?.focus();
        } else if (e.key === "Escape" && !typing) {
            if (editing) {
                e.stopPropagation();
                editing = false;
            } else if (detail) {
                e.stopPropagation();
                detail = false;
                scrubPoint = null;
            }
        }
    }

    function updateListRail() {
        const el = listEl;
        if (!el) return;
        const { scrollTop, clientHeight, scrollHeight } = el;
        hasMore = scrollTop + clientHeight < scrollHeight - 2;
        if (scrollHeight <= clientHeight + 2) {
            thumbHeight = 0;
            return;
        }
        const track = Math.max(1, clientHeight - 10);
        thumbHeight = Math.max(28, Math.round((clientHeight / scrollHeight) * track));
        const maxScroll = Math.max(1, scrollHeight - clientHeight);
        thumbTop = Math.round((scrollTop / maxScroll) * (track - thumbHeight));
    }

    function onListScroll() {
        updateListRail();
        listScrolling = true;
        clearTimeout(listScrollTimer);
        listScrollTimer = window.setTimeout(() => (listScrolling = false), 500);
    }

    function watchList(el: HTMLDivElement) {
        listEl = el;
        updateListRail();
        const ro = new ResizeObserver(updateListRail);
        ro.observe(el);
        return () => ro.disconnect();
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

    function kindLabel(hit: SearchHit): string {
        const k =
            hit.market === "crypto"
                ? "Crypto"
                : hit.market === "metal"
                  ? "Futures"
                  : hit.market === "bond"
                    ? "Yield"
                    : hit.instrumentType === "ETF"
                      ? "ETF"
                      : "Stock";
        return hit.exchange ? `${k} · ${hit.exchange}` : k;
    }

    function hitPriceText(hit: SearchHit): string {
        const q = finance.quotes[hit.symbol];
        if (q) return finance.priceOf(q).formatted;
        if (typeof hit.price === "number") return formatAssetPrice(hit.price, hit.currency ?? "USD", hit.market);
        return "";
    }
</script>

<svelte:window onkeydown={onWindowKeyDown} />

<div
    class="fin-root"
    {@attach mountFinance}
    {@attach syncWatch}
    {@attach syncChart}
    {@attach syncSentiment}
    {@attach syncMood}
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
                {:else if view === "sentiment"}
                    <SentimentView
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
                                            <span>{sessionText}</span>
                                            {#if active.delayed}
                                                <span class="fh-tag">Delayed</span>
                                            {/if}
                                        </div>
                                    {/if}
                                </div>
                            </div>
                            <div class="detail-price-col">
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
                                <button
                                    type="button"
                                    class="pin-orb"
                                    aria-pressed={activePinned}
                                    aria-label={activePinned ? `Unpin ${active.symbol}` : `Pin ${active.symbol}`}
                                    onclick={() => finance.togglePin(active.symbol)}
                                >
                                    <Icon name={activePinned ? "pinFill" : "pinLine"} size={14} />
                                </button>
                            </div>
                        </div>

                        <div class="detail-tools">
                            <div class="r-chips" role="group" aria-label="Timeframe">
                                {#each FULL_TIMEFRAMES as tf (tf)}
                                    <button
                                        type="button"
                                        class={["r-chip", timeframe === tf && "on"]}
                                        aria-pressed={timeframe === tf}
                                        onclick={() => (timeframe = tf)}
                                    >
                                        {tf}
                                    </button>
                                {/each}
                            </div>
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
                        </div>

                        <div class="stats-5">
                            {#each detailStats as [k, v] (k)}
                                <div class={["stat-cell", scrubPoint && "scrub"]}>
                                    <span class="stat-k">{k}</span>
                                    <span class="stat-v">{v}</span>
                                </div>
                            {/each}
                        </div>
                    </div>
                {:else}
                    <div class="split">
                        <div class="list-panel">
                            <div class={["list-search", searchFocused && "focused"]}>
                                <Icon name="search" size={13} class="ls-icon" />
                                <input
                                    bind:this={searchInputEl}
                                    type="text"
                                    class="ls-input"
                                    placeholder="Search markets…"
                                    aria-label="Search markets"
                                    bind:value={searchQuery}
                                    onfocus={() => {
                                        searchFocused = true;
                                        holdFocus(true);
                                    }}
                                    onblur={() => {
                                        searchFocused = false;
                                        holdFocus(false);
                                    }}
                                    oninput={onSearchInput}
                                    onkeydown={onSearchKeyDown}
                                />
                                {#if searchQuery}
                                    <button
                                        type="button"
                                        class="ls-clear"
                                        aria-label="Clear search"
                                        onpointerdown={(e) => e.preventDefault()}
                                        onclick={() => {
                                            searchQuery = "";
                                            void finance.search("");
                                        }}
                                    >
                                        <Icon name="close" size={12} />
                                    </button>
                                {:else}
                                    <span class="ls-kbd" aria-hidden="true">{searchFocused ? "Esc" : "/"}</span>
                                {/if}
                            </div>

                            {#if showingSearch}
                                {@const list = searchQuery.trim() ? finance.searchResults : recentHits}
                                {@const isRecent = !searchQuery.trim()}
                                <div class="list-scroll-wrap">
                                    <div class="list-col">
                                        <div class="res-sec">
                                            {#if isRecent}
                                                <Icon name="history" size={11} />
                                                <span>Recent</span>
                                            {:else}
                                                <span>{finance.searching ? "Searching…" : "Results"}</span>
                                            {/if}
                                        </div>
                                        {#each list as hit (hit.symbol)}
                                            {@const pinned = finance.isPinned(hit.symbol)}
                                            <div class={["res-row", active.symbol === hit.symbol && "on"]}>
                                                <button
                                                    type="button"
                                                    class="res-main"
                                                    onpointerdown={(e) => e.preventDefault()}
                                                    onclick={() => {
                                                        finance.pickFromSearch(hit);
                                                        searchQuery = "";
                                                        searchInputEl?.blur();
                                                    }}
                                                >
                                                    <AssetBadge symbol={hit.symbol} market={hit.market} size={24} />
                                                    <div class="t-id">
                                                        <span class="t-sym">{hit.symbol}</span>
                                                        <span class="res-kind">{hit.name} · {kindLabel(hit)}</span>
                                                    </div>
                                                    <span class="res-p">{hitPriceText(hit)}</span>
                                                </button>
                                                <button
                                                    type="button"
                                                    class={["pin-btn", pinned && "on"]}
                                                    aria-pressed={pinned}
                                                    aria-label={pinned ? `Unpin ${hit.symbol}` : `Pin ${hit.symbol}`}
                                                    onpointerdown={(e) => e.preventDefault()}
                                                    onclick={() => finance.togglePin(hit.symbol, hit)}
                                                >
                                                    <Icon name={pinned ? "pinFill" : "pinLine"} size={14} />
                                                </button>
                                            </div>
                                        {/each}
                                    </div>
                                </div>
                            {:else}
                                <div class={["list-scroll-wrap", hasMore && "has-more"]}>
                                    <div class="list-col stale-dim" onscroll={onListScroll} {@attach watchList}>
                                        {#each finance.pinnedQuotes as q (q.symbol)}
                                            {@const p = finance.priceOf(q)}
                                            {@const sparkTone = p.flat
                                                ? "var(--accent)"
                                                : p.up
                                                  ? "var(--fin-up)"
                                                  : "var(--fin-down)"}
                                            <button
                                                type="button"
                                                class={["t-row", active.symbol === q.symbol && "on"]}
                                                aria-current={active.symbol === q.symbol ? "true" : undefined}
                                                onclick={() => finance.select(q.symbol)}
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
                                                    <span class="t-price">{p.formatted}</span>
                                                    <span class={["t-pct", p.up ? "up" : "down"]}>{p.pct}</span>
                                                </div>
                                            </button>
                                        {/each}
                                    </div>
                                    {#if thumbHeight > 0}
                                        <div class="scroll-rail" aria-hidden="true">
                                            <div
                                                class={["scroll-thumb", listScrolling && "active"]}
                                                style:height="{thumbHeight}px"
                                                style:transform="translateY({thumbTop}px)"
                                            ></div>
                                        </div>
                                    {/if}
                                </div>
                            {/if}
                        </div>

                        <section class="carved focus-pane stale-dim" aria-label="{active.symbol} overview">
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
                                                    <span class="muted">{sessionText}</span>
                                                    {#if active.delayed}
                                                        <span class="fh-tag">Delayed</span>
                                                    {/if}
                                                {/if}
                                            </div>
                                        </div>
                                    </div>
                                    <div class="fh-right">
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
                                    </div>
                                </div>

                                <div class="focus-bar">
                                    <div class="r-chips" role="group" aria-label="Timeframe">
                                        {#each FOCUS_TIMEFRAMES as tf (tf)}
                                            <button
                                                type="button"
                                                class={["r-chip", timeframe === tf && "on"]}
                                                aria-pressed={timeframe === tf}
                                                onclick={() => (timeframe = tf)}
                                            >
                                                {tf}
                                            </button>
                                        {/each}
                                    </div>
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
                            </div>

                            <div class="stats-strip">
                                {#each assetStats.slice(0, 4) as [k, v] (k)}
                                    <div class="stat-cell">
                                        <span class="stat-k">{k}</span>
                                        <span class="stat-v">{v}</span>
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
                        <Button variant="control" size="sm" selected onclick={() => (editing = false)}>
                            <span class="done-icon"><Icon name="check" size={14} /></span>
                            <span>Done</span>
                        </Button>
                    </div>
                {:else}
                    <div class="f-dock-l">
                        <Segmented
                            items={VIEWS}
                            value={view}
                            label="Finance view"
                            size="sm"
                            onchange={(v) => {
                                view = v;
                                detail = false;
                                scrubPoint = null;
                            }}
                        />
                    </div>
                    <div class="f-dock-c">
                        {#if finance.stale}
                            <span class="stale-banner">
                                {#if finance.error === "offline"}
                                    <Icon name="wifiOff" size={13} />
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
                        {:else if view === "markets" && finance.live}
                            <span class="live-pill">
                                <span class="live-dot" aria-hidden="true"></span>
                                <span>Live</span>
                            </span>
                        {:else}
                            <span class="dock-quiet">
                                {formatAge(
                                    view === "sentiment"
                                        ? Math.max(0, Math.floor((finance.nowMs - finance.sentiment.fetchedAt) / 1000))
                                        : finance.ageSeconds,
                                )}
                            </span>
                        {/if}
                    </div>
                    <div class="f-dock-r">
                        <Button
                            variant="control"
                            size="sm"
                            onclick={() => {
                                editing = true;
                                detail = false;
                            }}
                        >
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

    .list-search {
        flex: none;
        display: flex;
        align-items: center;
        gap: 7px;
        height: 30px;
        padding: 0 11px;
        margin-bottom: 7px;
        border-radius: 11px;
        corner-shape: superellipse(1.3);
        background: color-mix(in oklab, var(--ink) 5%, transparent);
        box-shadow:
            inset 0 1px 0 var(--fin-card-rim),
            inset 0 0 0 1px var(--fin-card-edge);
        color: var(--ink-muted);
        font: 400 12px/1 var(--font-sans);
    }

    @media (prefers-color-scheme: light) {
        .list-search {
            background: color-mix(in oklab, white 64%, transparent);
        }
    }

    .list-search.focused {
        color: var(--ink);
        box-shadow:
            inset 0 1px 0 var(--fin-card-rim),
            inset 0 0 0 1px color-mix(in oklab, var(--accent) 42%, transparent);
    }

    .list-search.focused :global(.ls-icon) {
        color: var(--accent);
    }

    .ls-input {
        flex: 1;
        min-width: 0;
        background: transparent;
        border: 0;
        color: var(--ink);
        caret-color: var(--accent);
        font: 400 12px/1 var(--font-sans);
    }

    .ls-input::placeholder {
        color: var(--ink-muted);
    }

    .ls-kbd {
        margin-left: auto;
        font: 500 11px/1 var(--font-display);
        padding: 2px 5px;
        border-radius: 5px;
        background: color-mix(in oklab, var(--ink) 7%, transparent);
        color: var(--ink-muted);
        opacity: 0.78;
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
        transition: background-color 180ms ease;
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
        border-radius: 13px;
        corner-shape: superellipse(1.3);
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
        background: color-mix(in oklab, var(--accent) 7.5%, var(--fin-card-hi));
        box-shadow:
            inset 0 1px 0 color-mix(in oklab, var(--accent) 26%, var(--fin-card-rim)),
            inset 0 0 0 1px color-mix(in oklab, var(--accent) 20%, var(--fin-card-edge));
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
        border-radius: 13px;
        corner-shape: superellipse(1.3);
    }

    .res-row.on {
        background: color-mix(in oklab, var(--accent) 7.5%, var(--fin-card-hi));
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

    .pin-btn {
        width: 28px;
        height: 28px;
        border-radius: 999px;
        display: grid;
        place-items: center;
        background: var(--item);
        color: var(--ink-soft);
        cursor: pointer;
    }

    .pin-btn.on {
        background: color-mix(in oklab, var(--accent) 16%, var(--item));
        color: var(--accent);
        box-shadow: inset 0 0 0 1px color-mix(in oklab, var(--accent) 32%, transparent);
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
        box-shadow: inset 0 0 0 1px var(--fin-card-edge);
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

    .r-chips {
        display: inline-flex;
        align-items: center;
        gap: 2px;
    }

    .r-chip {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        height: 24px;
        padding: 0 8px;
        border-radius: 999px;
        font: 500 11.5px/1 var(--font-display);
        font-variant-numeric: tabular-nums;
        color: var(--ink-muted);
        cursor: pointer;
    }

    .r-chip.on {
        color: var(--ink);
        background: color-mix(in oklab, var(--accent) 12%, var(--item));
        box-shadow: inset 0 0 0 1px color-mix(in oklab, var(--accent) 28%, transparent);
    }

    @media (prefers-color-scheme: light) {
        .r-chip.on {
            background: color-mix(in oklab, var(--accent) 10%, color-mix(in oklab, white 76%, transparent));
        }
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
        border-top: 1px solid var(--fin-card-edge);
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

    .pin-orb {
        width: 30px;
        height: 30px;
        border-radius: 999px;
        display: grid;
        place-items: center;
        background: var(--item);
        color: var(--ink-soft);
        cursor: pointer;
    }

    .pin-orb[aria-pressed="true"] {
        background: color-mix(in oklab, var(--accent) 16%, var(--item));
        color: var(--accent);
        box-shadow: inset 0 0 0 1px color-mix(in oklab, var(--accent) 32%, transparent);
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
        border-top: 1px solid var(--fin-card-edge);
    }

    .stats-5 .stat-cell.scrub .stat-k {
        color: var(--ink-soft);
    }

    .f-dock {
        position: relative;
        height: 36px;
        display: grid;
        grid-template-columns: 1fr auto 1fr;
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

    .live-pill,
    .dock-quiet,
    .edit-hint {
        display: inline-flex;
        align-items: center;
        gap: 6px;
        font: 400 12px/1 var(--font-sans);
        color: var(--ink-muted);
        white-space: nowrap;
    }

    .live-dot {
        width: 6px;
        height: 6px;
        border-radius: 999px;
        background: var(--fin-up);
        box-shadow: 0 0 8px color-mix(in oklab, var(--fin-up) 65%, transparent);
        flex: none;
    }

    .stale-banner {
        display: inline-flex;
        align-items: center;
        gap: 8px;
        height: 28px;
        padding: 0 8px 0 11px;
        border-radius: 999px;
        background: color-mix(in oklab, var(--ink) 6.5%, transparent);
        box-shadow: inset 0 0 0 1px var(--glass-edge);
        font: 400 12px/1 var(--font-sans);
        color: var(--ink-soft);
        white-space: nowrap;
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
