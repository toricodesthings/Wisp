<script lang="ts">
    import Pressable from "../ui/primitives/Pressable.svelte";
    import type { PageProps } from "../island/pageProps.ts";
    import { untrack } from "svelte";
    import type { Page } from "../island/Shelf.svelte";
    import Shelf from "../island/Shelf.svelte";
    import { REACTIONS, financeMood, type Reaction } from "../mascot/mood.ts";
    import type { EmotionName } from "../mascot/rig.ts";
    import { finance } from "../modules/finance.svelte.ts";
    import {
        ASSET_META,
        FOCUS_TIMEFRAMES,
        formatAge,
        formatAssetPrice,
        formatScrubTime,
        hasPrice,
        FULL_TIMEFRAMES,
        type AssetMeta,
        type AssetQuote,
        type ChartMode,
        type FinanceView,
        isOfKind,
        toSearchHit,
        type OhlcPoint,
        type SearchHit,
        type Timeframe,
    } from "../modules/finance.ts";
    import { smooth } from "../modules/system.ts";
    import { holdFocus } from "../platform/window.ts";
    import { settings } from "../settings.svelte.ts";
    import Icon from "../ui/Icon.svelte";
    import type { IconName } from "../ui/icons.ts";
    import Button from "../ui/primitives/Button.svelte";
    import Skeleton from "../ui/primitives/Skeleton.svelte";
    import Segmented from "../ui/primitives/Segmented.svelte";
    import Search from "../ui/primitives/Search.svelte";
    import AssetBadge from "../ui/finance/AssetBadge.svelte";
    import FlipPrice from "../ui/finance/FlipPrice.svelte";
    import MarketChart from "../ui/finance/MarketChart.svelte";
    import MarketCustomizer from "../ui/finance/MarketCustomizer.svelte";
    import { ScrollRail } from "../ui/finance/scrollRail.svelte.ts";
    import SentimentView from "../ui/finance/SentimentView.svelte";
    import PinButton from "../ui/finance/PinButton.svelte";
    import StatRow from "../ui/finance/StatRow.svelte";
    import ScrollThumb from "../ui/ScrollThumb.svelte";

    type Props = PageProps;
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
    let holdingTile = $state(false);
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
    const recentHits = $derived(recentQuotes.filter((q) => isOfKind(q.market, kind)).map((q) => toSearchHit(q)));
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
        const fresh = (q: AssetMeta) => isOfKind(q.market, trayKind) && !finance.isPinned(q.symbol);
        const recent = recentQuotes.filter(fresh).map((q) => toSearchHit(q));
        const seen = new Set(recent.map((h) => h.symbol));
        const suggested = ASSET_META.filter((q) => fresh(q) && !seen.has(q.symbol)).map((q) => toSearchHit(q, false));
        return [...recent, ...suggested].slice(0, 5);
    });

    function clearSearch() {
        clearTimeout(searchTimer);
        searchQuery = "";
        void finance.search("");
    }

    const chartProps = $derived({
        candles: activeChart.candles,
        prevClose: activePrice.prevClose,
        market: active.market,
        timeframe,
        stale: finance.stale,
    });

    function setEditing(on: boolean) {
        editing = on;
        detail = false;
        clearSearch();
        finance.extraWatch = on ? ASSET_META.map((q) => q.symbol) : [];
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

    function escapeTarget(): (() => void) | undefined {
        if (editing) return holdingTile ? undefined : () => setEditing(false);
        if (!detail) return undefined;
        return () => {
            detail = false;
            scrubPoint = null;
        };
    }

    function focusSearch(e: KeyboardEvent) {
        if (view === "sentiment" || detail || editing) return;
        e.preventDefault();
        holdFocus(true);
        searchInputEl?.focus();
    }

    function onWindowKeyDown(e: KeyboardEvent) {
        if (e.defaultPrevented) return;
        const tag = (e.target as HTMLElement | null)?.tagName;
        if (tag === "INPUT" || tag === "TEXTAREA") return;
        if (e.key === "/") return focusSearch(e);
        const close = e.key === "Escape" ? escapeTarget() : undefined;
        if (!close) return;
        e.preventDefault();
        e.stopPropagation();
        close();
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
        return smooth(
            points.map((v, i): [number, number] => [
                pad + (i / (points.length - 1)) * (w - pad * 2),
                h - pad - ((v - min) / span) * (h - pad * 2),
            ]),
        );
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

{#snippet flip(size: number)}
    <FlipPrice value={activePrice.formatted} numeric={activePrice.price} {size} weight={460} animate={!finance.stale} />
{/snippet}

{#snippet deltaPill()}
    <span class={["delta-pill", activePrice.up ? "up" : "down"]}>{activePrice.delta} ({activePrice.pct})</span>
{/snippet}

{#snippet timeframes(label: string, list: readonly Timeframe[])}
    <Segmented
        size="xs"
        {label}
        items={list.map((tf) => ({ id: tf, label: tf }))}
        value={timeframe}
        onchange={(tf) => (timeframe = tf)}
    />
{/snippet}

{#snippet row(q: AssetQuote)}
    {const p = $derived(finance.priceOf(q))}
    {const known = $derived(hasPrice(q))}
    {const sparkTone = $derived(p.flat ? "var(--accent)" : p.up ? "var(--fin-up)" : "var(--fin-down)")}
    <Pressable
        class={["row t-row", active.symbol === q.symbol && "on"]}
        aria-current={active.symbol === q.symbol ? "true" : undefined}
        aria-label={known ? undefined : q.symbol}
        onclick={() => selectTicker(q.symbol)}
    >
        <AssetBadge symbol={q.symbol} market={q.market} size={28} />
        <div class="t-id">
            <span class="t-sym">{q.symbol}</span>
            <span class="t-name truncate">{q.name}</span>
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
    </Pressable>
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
                class="fin-atmos atmos"
                style:--wash={washColor}
                style:--wash-x={washPos.x}
                style:--wash-y={washPos.y}
                aria-hidden="true"
            ></div>
        {/snippet}

        {#snippet body()}
            {#key editing ? "edit" : detail ? "detail" : view === "sentiment"}
                <div class={["stage fade-in", finance.stale && "is-stale"]}>
                    {#if editing}
                        <MarketCustomizer
                            items={finance.pinnedQuotes}
                            onreorder={(from, to) => finance.reorder(from, to)}
                            onunpin={(sym) => finance.unpin(sym)}
                            bind:holding={holdingTile}
                        />
                        <section class="carved tray" aria-label="Pin markets">
                            <div class="tray-top">
                                <Search
                                    placeholder="Search markets…"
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
                                    {const pinned = $derived(finance.isPinned(hit.symbol))}
                                    <div class="tray-card well">
                                        <div class="tc-top">
                                            <AssetBadge symbol={hit.symbol} market={hit.market} size={18} />
                                            <span>{hit.symbol}</span>
                                        </div>
                                        <div class="tc-nm truncate">
                                            {searchQuery.trim() ? `${hit.name} · ${kindOf(hit)}` : hit.name}
                                        </div>
                                        <div class="tc-foot">
                                            <span class="tc-p">{hitPriceText(hit)}</span>
                                            <PinButton
                                                symbol={hit.symbol}
                                                {pinned}
                                                size="chip"
                                                iconSize={12}
                                                onpointerdown={(e) => e.preventDefault()}
                                                onclick={() => finance.togglePin(hit.symbol, hit)}
                                            />
                                        </div>
                                    </div>
                                {:else}
                                    {#if finance.searching}
                                        {#each { length: 3 } as _, i (i)}
                                            <div class="tray-card well" role="status" aria-label="Loading results">
                                                <div class="tc-top">
                                                    <Skeleton w={18} h={18} r={999} />
                                                    <Skeleton w="5ch" />
                                                </div>
                                                <div class="tc-nm truncate"><Skeleton w="80%" /></div>
                                            </div>
                                        {/each}
                                    {:else}
                                        <p class="tray-empty caption">{searchQuery.trim() ? "No matches" : ""}</p>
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
                                            <span class="detail-name caption">{active.name}</span>
                                        </div>
                                        {#if !finance.stale}
                                            <div class="fh-sub muted">
                                                {#if active.exchange}
                                                    <span>{active.exchange}</span>
                                                    <span>·</span>
                                                {/if}
                                                {#if activeKnown}
                                                    <span>{sessionText}</span>
                                                {:else}
                                                    <Skeleton w="6em" />
                                                {/if}
                                                {#if active.delayed}
                                                    <span class="fh-tag">Delayed</span>
                                                {/if}
                                            </div>
                                        {/if}
                                    </div>
                                </div>
                                <div class="detail-price-col">
                                    {#if activeKnown}
                                        {@render flip(30)}
                                        {@render deltaPill()}
                                    {:else}
                                        <Skeleton w="7ch" h={30} />
                                        <Skeleton w="9ch" h={22} r={999} />
                                    {/if}
                                    <PinButton
                                        symbol={active.symbol}
                                        pinned={activePinned}
                                        size={28}
                                        iconSize={14}
                                        onclick={() => finance.togglePin(active.symbol)}
                                    />
                                </div>
                            </div>

                            <div class="detail-tools">
                                {@render timeframes("Detail timeframe", FULL_TIMEFRAMES)}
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
                                    <Skeleton w={656} h={138} r="var(--r-tile)" />
                                {:else}
                                    <MarketChart
                                        {...chartProps}
                                        mode={chartMode}
                                        width={656}
                                        height={138}
                                        liveGuide
                                        label="{active.symbol} {timeframe} price chart"
                                        onscrub={(pt) => (scrubPoint = pt)}
                                    />
                                {/if}
                            </div>

                            <StatRow
                                items={detailStats.map(([k, v]) => ({ k, v, pending: !activeKnown }))}
                                skeletonWidth="5ch"
                                gap={12}
                                scrub={Boolean(scrubPoint)}
                            />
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
                                                <Button
                                                    variant="ghost"
                                                    size={20}
                                                    aria-label="Clear search"
                                                    onpointerdown={(e) => e.preventDefault()}
                                                    onclick={clearSearch}
                                                >
                                                    <Icon name="close" size={12} />
                                                </Button>
                                            {:else}
                                                <kbd class="ml-auto" aria-hidden="true">
                                                    {searchFocused ? "Esc" : "/"}
                                                </kbd>
                                            {/if}
                                        {/snippet}
                                    </Search>
                                </div>

                                {#if showingSearch}
                                    {const list = $derived(searchQuery.trim() ? results : recentHits)}
                                    {const isRecent = $derived(!searchQuery.trim())}
                                    <div class="list-scroll-wrap">
                                        <div class="list-col">
                                            <div class="res-sec">
                                                {#if isRecent}
                                                    <Icon name="history" size={12} />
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
                                                                    <span class="res-kind truncate">
                                                                        <Skeleton w="10ch" />
                                                                    </span>
                                                                </div>
                                                                <span class="res-p"><Skeleton w="6ch" /></span>
                                                            </div>
                                                        </div>
                                                    {/each}
                                                </div>
                                            {/if}
                                            {#each list as hit (hit.symbol)}
                                                {const pinned = $derived(finance.isPinned(hit.symbol))}
                                                <div class={["row res-row", active.symbol === hit.symbol && "on"]}>
                                                    <Pressable
                                                        class="res-main"
                                                        onpointerdown={(e) => e.preventDefault()}
                                                        onclick={() => pickSearchHit(hit, searchInputEl)}
                                                    >
                                                        <AssetBadge symbol={hit.symbol} market={hit.market} size={24} />
                                                        <div class="t-id">
                                                            <span class="t-sym">{hit.symbol}</span>
                                                            <span class="res-kind truncate">
                                                                {hit.name} · {kindLabel(hit)}
                                                            </span>
                                                        </div>
                                                        <span class="res-p">{hitPriceText(hit)}</span>
                                                    </Pressable>
                                                    <PinButton
                                                        symbol={hit.symbol}
                                                        {pinned}
                                                        size={28}
                                                        iconSize={14}
                                                        onpointerdown={(e) => e.preventDefault()}
                                                        onclick={() => finance.togglePin(hit.symbol, hit)}
                                                    />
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
                                                    <Icon name="history" size={12} />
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
                                        <ScrollThumb rail={listRail} />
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
                                                {@render flip(26)}
                                                <div class="fh-delta-row">
                                                    {@render deltaPill()}
                                                </div>
                                            {:else}
                                                <Skeleton w="7ch" h={26} />
                                                <div class="fh-delta-row"><Skeleton w="9ch" h={22} r={999} /></div>
                                            {/if}
                                        </div>
                                    </div>

                                    <div class="focus-bar">
                                        {@render timeframes("Focus timeframe", FOCUS_TIMEFRAMES)}
                                        <Button
                                            variant="control"
                                            size="chip"
                                            onclick={() => {
                                                detail = true;
                                                scrubPoint = null;
                                            }}
                                        >
                                            <Icon name="expand" size={12} />
                                            <span>Full chart</span>
                                        </Button>
                                    </div>
                                </div>

                                <div class="focus-chart">
                                    {#if finance.chartPending(active.symbol, timeframe)}
                                        <Skeleton w={376} h={122} r="var(--r-tile)" />
                                    {:else}
                                        <MarketChart
                                            {...chartProps}
                                            mode="line"
                                            width={376}
                                            height={122}
                                            label="{active.symbol} {timeframe} chart"
                                        />
                                    {/if}
                                </div>

                                <StatRow
                                    items={assetStats.slice(0, 4).map(([k, v]) => ({ k, v, pending: !activeKnown }))}
                                    skeletonWidth="5ch"
                                />
                            </section>
                        </div>
                    {/if}
                </div>
            {/key}
        {/snippet}

        {#snippet bottom()}
            <div class="f-dock">
                {#if editing}
                    <div class="f-dock-l"></div>
                    <div class="f-dock-c">
                        <span class="edit-hint caption">Drag to reorder · <kbd>Esc</kbd> cancels</span>
                    </div>
                    <div class="f-dock-r">
                        <Button variant="control" size="sm" selected onclick={() => setEditing(false)}>
                            <span class="done-icon"><Icon name="check" size={14} /></span>
                            <span>Done</span>
                        </Button>
                    </div>
                {:else}
                    <div class="f-dock-l">
                        {#if finance.stale}
                            <span class="dock-card stale">
                                {#if finance.error === "offline"}
                                    <Icon name="wifiOff" size={13} />
                                {:else}
                                    <span class="live-dot" aria-hidden="true"></span>
                                {/if}
                                <span>
                                    {formatAge(finance.ageSeconds)} ·
                                    {finance.error === "offline" ? "Offline" : "Unavailable"}
                                </span>
                                <Button variant="ghost" size="chip" onclick={() => void finance.retry()}>
                                    <Icon name="retry" size={12} />
                                    <span>Try again</span>
                                </Button>
                            </span>
                        {:else if view === "sentiment"}
                            {#if finance.sentiment.fetchedAt > 0}
                                <span class="dock-card">
                                    {formatAge((finance.nowMs - finance.sentiment.fetchedAt) / 1000)}
                                </span>
                            {/if}
                        {:else if finance.quotesPending}
                            <span class="dock-card"><Skeleton w="5em" /></span>
                        {:else}
                            <span class="dock-card">
                                <span class={["live-dot", finance.live && "on"]} aria-hidden="true"></span>
                                <span>{finance.live ? "Live" : formatAge(finance.ageSeconds)}</span>
                                {#if view === "crypto" && finance.dominance !== null}
                                    <span class="dock-sep" aria-hidden="true"></span>
                                    <span class="dock-meta caption">
                                        BTC Dom <b>{finance.dominance.toFixed(1)}%</b>
                                    </span>
                                {/if}
                            </span>
                        {/if}
                    </div>
                    <div class="f-dock-c">
                        <Segmented items={VIEWS} value={view} label="Finance view" size="sm" onchange={changeView} />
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
        background:
            radial-gradient(
                58% 66% at var(--wash-x, 72%) var(--wash-y, 54%),
                color-mix(in oklab, var(--wash, var(--fin-up)) var(--fin-wash-op, 13%), transparent),
                transparent 72%
            ),
            radial-gradient(44% 52% at 24% 88%, color-mix(in oklab, var(--accent) 6.5%, transparent), transparent 74%);
        mask-image: linear-gradient(to bottom, transparent 44px, black 128px);
    }

    @media (prefers-color-scheme: light) {
        .fin-atmos {
            --fin-wash-op: 10%;
        }
    }

    .stage {
        position: relative;
        width: 100%;
        height: 332px;
        margin: 0 auto;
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
        gap: 16px;
    }

    .list-panel {
        position: relative;
        display: flex;
        flex-direction: column;
        min-height: 0;
        height: 332px;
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

    :global(.pressable.t-row) {
        display: grid;
        grid-template-columns: 28px minmax(0, 1fr) 40px auto;
        align-items: center;
        gap: 8px;
        height: 44px;
        flex: none;
        padding: 0 12px;
        background: transparent;
        text-align: left;
        cursor: pointer;
    }

    @media (hover: hover) {
        :global(.pressable.t-row:not(.on):hover) {
            background: var(--row-hover);
        }
    }

    :global(.pressable.t-row.on) {
        background: color-mix(in oklab, var(--accent) 7.5%, var(--card-hi));
        box-shadow:
            inset 0 1px 0 color-mix(in oklab, var(--accent) 26%, var(--card-rim)),
            inset 0 0 0 1px color-mix(in oklab, var(--accent) 20%, var(--card-edge));
    }

    .t-id {
        min-width: 0;
        display: flex;
        flex-direction: column;
        gap: 2px;
    }

    .t-sym {
        font: 550 var(--t-sm)/1 var(--font-display);
        color: var(--ink);
        letter-spacing: 0;
    }

    :global(.pressable.t-row.on) .t-name {
        color: var(--ink-soft);
    }

    .t-name,
    .tc-nm,
    .res-kind {
        font: 400 var(--t-xs)/1.1 var(--font-sans);
        color: var(--ink-muted);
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
        gap: 2px;
    }

    .t-price {
        font: 500 var(--t-sm)/1 var(--font-display);
        font-variant-numeric: tabular-nums;
        color: var(--ink);
    }

    .t-pct {
        font: 500 var(--t-xs)/1 var(--font-sans);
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
        gap: 4px;
        flex: none;
        padding: 2px 4px;
        font: 500 var(--t-xs)/1 var(--font-sans);
        color: var(--ink-muted);
        opacity: 0.85;
    }

    .list-sec.spaced {
        margin-top: 4px;
    }

    .tray {
        height: 134px;
        padding: 12px;
        display: flex;
        flex-direction: column;
        gap: 8px;
    }

    .tray-top {
        display: flex;
        align-items: center;
        gap: 12px;
    }

    .tray-cards {
        display: grid;
        grid-template-columns: repeat(5, minmax(0, 1fr));
        gap: 8px;
    }

    .tray-card {
        min-width: 0;
        padding: 8px;
        display: flex;
        flex-direction: column;
        gap: 4px;
    }

    .tc-top {
        display: flex;
        align-items: center;
        gap: 6px;
        font: 550 var(--t-xs)/1 var(--font-sans);
        color: var(--ink);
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
    }

    .tc-p,
    .res-p {
        font: 500 var(--t-xs)/1 var(--font-sans);
        font-variant-numeric: tabular-nums;
        color: var(--ink-soft);
    }

    .tray-empty {
        grid-column: 1 / -1;
        padding: 16px 4px;
    }

    .res-sec {
        display: inline-flex;
        align-items: center;
        gap: 4px;
        padding: 4px 12px 2px;
        font: 500 var(--t-xs)/1 var(--font-sans);
        color: var(--ink-muted);
    }

    .res-row {
        display: grid;
        grid-template-columns: minmax(0, 1fr) 28px;
        align-items: center;
        gap: 8px;
        height: 44px;
        flex: none;
        padding: 0 8px 0 12px;
    }

    .res-row.on {
        background: color-mix(in oklab, var(--accent) 7.5%, var(--card-hi));
    }

    .res-main,
    :global(.pressable.res-main) {
        display: grid;
        grid-template-columns: 24px minmax(0, 1fr) auto;
        align-items: center;
        gap: 8px;
        min-width: 0;
        text-align: left;
        cursor: pointer;
    }

    .focus-pane {
        padding: 16px;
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
        gap: 12px;
    }

    .fh-id-wrap {
        display: flex;
        align-items: center;
        gap: 12px;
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
        gap: 8px;
    }

    .fh-sym {
        font: 600 var(--t-md)/1 var(--font-display);
        letter-spacing: 0;
        color: var(--ink);
    }

    .fh-ex,
    .fh-tag {
        font: 500 var(--t-xs)/1 var(--font-sans);
        color: var(--ink-muted);
        padding: 2px 8px;
        border-radius: 999px;
    }

    .fh-ex {
        background: color-mix(in oklab, var(--ink) 5.5%, transparent);
    }

    .fh-tag {
        box-shadow: inset 0 0 0 1px var(--card-edge);
    }

    .fh-sub {
        font: 400 var(--t-xs)/1.2 var(--font-sans);
        color: var(--ink-soft);
        display: flex;
        align-items: center;
        gap: 4px;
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
        gap: 4px;
        flex: none;
    }

    .fh-delta-row {
        display: flex;
        align-items: center;
        gap: 8px;
    }

    .delta-pill {
        display: inline-flex;
        align-items: center;
        gap: 4px;
        padding: 4px 8px;
        border-radius: 999px;
        font: 500 var(--t-xs)/1 var(--font-sans);
        font-variant-numeric: tabular-nums;
        letter-spacing: 0;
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
        margin-top: 12px;
    }

    .focus-chart {
        margin: 4px -2px 0;
    }

    .detail-wrap {
        flex: 1;
        display: flex;
        flex-direction: column;
        justify-content: space-between;
        padding: 16px;
    }

    .detail-top {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 12px;
    }

    .detail-id {
        display: flex;
        align-items: center;
        gap: 12px;
    }

    .detail-price-col {
        display: flex;
        align-items: center;
        gap: 8px;
    }

    .detail-tools {
        display: flex;
        align-items: center;
        justify-content: space-between;
        margin-top: 12px;
    }

    .detail-chart {
        margin: 8px -4px 0;
    }

    .f-dock {
        position: relative;
        height: 36px;
        display: grid;
        grid-template-columns: 1fr auto 1fr;
        align-items: center;
        gap: 12px;
    }

    .f-dock-l,
    .f-dock-c,
    .f-dock-r {
        display: flex;
        align-items: center;
        gap: 8px;
    }

    .f-dock-l {
        justify-self: start;
    }

    .f-dock-c {
        justify-self: center;
    }

    .f-dock-r {
        justify-self: end;
    }

    .edit-hint {
        display: inline-flex;
        align-items: center;
        gap: 8px;
        white-space: nowrap;
    }

    .dock-sep {
        width: 1px;
        height: 11px;
        background: var(--glass-edge);
    }

    .dock-meta {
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
        box-shadow: 0 0 0 2px color-mix(in oklab, var(--accent) 28%, transparent);
    }

    .dock-card {
        display: inline-flex;
        align-items: center;
        gap: 8px;
        height: 36px;
        padding: 0 12px;
        border-radius: 999px;
        background: color-mix(in oklab, var(--ink) 6.5%, transparent);
        box-shadow: inset 0 0 0 1px var(--glass-edge);
        font: 400 var(--t-xs)/1 var(--font-sans);
        color: var(--ink-soft);
        white-space: nowrap;
    }

    .dock-card.stale {
        padding-right: 4px;
    }

    .done-icon {
        display: inline-flex;
        color: var(--accent);
    }
</style>
