<script lang="ts">
    import { MediaQuery } from "svelte/reactivity";
    import { cubicOut } from "svelte/easing";
    import { fade, slide } from "svelte/transition";
    import {
        formatRelativeTime,
        sentimentBand,
        sentimentLabel,
        type HeadlineItem,
        type MoodKind,
        type SentimentSnapshot,
    } from "../../modules/finance.ts";
    import Icon from "../Icon.svelte";
    import CardHead from "../CardHead.svelte";
    import Segmented from "../primitives/Segmented.svelte";
    import Skeleton from "../primitives/Skeleton.svelte";
    import AssetBadge from "./AssetBadge.svelte";
    import { ScrollRail } from "./scrollRail.svelte.ts";

    type Props = {
        gaugePending: boolean;
        newsPending: boolean;
        headlines: readonly HeadlineItem[];
        sentiment: SentimentSnapshot;
        nowMs: number;
        onopen: (id: string) => void;
    };
    let { gaugePending, newsPending, headlines, sentiment, nowMs, onopen }: Props = $props();

    const light = new MediaQuery("(prefers-color-scheme: light)");
    const still = new MediaQuery("(prefers-reduced-motion: reduce)");
    const arrive = (node: Element) => {
        const duration = still.current ? 0 : 380;
        const grow = slide(node, { duration, easing: cubicOut });
        const show = fade(node, { duration });
        return { duration, css: (t: number, u: number) => `${grow.css?.(t, u)};${show.css?.(t, u)}` };
    };
    const uid = $props.id();

    const newsRail = new ScrollRail(18);

    const NEWS_FILTERS = ["All", "Stocks", "Crypto"] as const;
    let newsFilter = $state<(typeof NEWS_FILTERS)[number]>("All");
    const shownHeadlines = $derived(
        newsFilter === "All"
            ? headlines
            : headlines.filter((h) => (h.market === "crypto") === (newsFilter === "Crypto")),
    );

    const moodAccent = (m: MoodKind) =>
        m === "up" ? "var(--fin-up)" : m === "down" ? "var(--fin-down)" : "var(--ink-muted)";
    const moodLabel = (m: MoodKind) => (m === "up" ? "Bullish" : m === "down" ? "Bearish" : "Neutral");
    const moodIcon = (m: MoodKind): "arrowUpRight" | "arrowDownRight" | "minus" =>
        m === "up" ? "arrowUpRight" : m === "down" ? "arrowDownRight" : "minus";

    const band = $derived(sentimentBand(sentiment.score));
    const bandColor = $derived(
        band === "greed" ? "var(--fin-up)" : band === "fear" ? "var(--fin-down)" : "var(--accent)",
    );
    const gauge = $derived.by(() => {
        const cx = 132;
        const cy = 108;
        const r = 82;
        const clamped = Math.max(0, Math.min(100, sentiment.score));
        const theta = Math.PI * (1 - clamped / 100);
        const px = cx + r * Math.cos(theta);
        const py = cy - r * Math.sin(theta);
        const ticks = [0, 25, 50, 75, 100].map((v) => {
            const t = Math.PI * (1 - v / 100);
            return {
                x1: (cx + (r - 15) * Math.cos(t)).toFixed(1),
                y1: (cy - (r - 15) * Math.sin(t)).toFixed(1),
                x2: (cx + (r - 20) * Math.cos(t)).toFixed(1),
                y2: (cy - (r - 20) * Math.sin(t)).toFixed(1),
            };
        });
        return { cx, cy, r, px, py, ticks };
    });

    const vixText = $derived.by(() => {
        if (sentiment.vix === null) return "—";
        const tag = sentiment.vix < 16 ? "Calm" : sentiment.vix < 24 ? "Normal" : "Elevated";
        return `${sentiment.vix.toFixed(1)} · ${tag}`;
    });
</script>

<div class="sent-split">
    <section class="carved news-folio" aria-label="Market headlines">
        <div class="news-head">
            <CardHead title="Market headlines">
                <Segmented
                    size="xs"
                    label="Headline filter"
                    items={NEWS_FILTERS.map((f) => ({ id: f, label: f }))}
                    value={newsFilter}
                    onchange={(f) => (newsFilter = f)}
                />
            </CardHead>
        </div>
        <div class={["news-scroll-wrap", newsRail.hasMore && "has-more"]}>
            <div class="news-list" onscroll={newsRail.onScroll} {@attach newsRail.attach}>
                {#if newsPending}
                    <div role="status" aria-label="Loading headlines">
                        {#each { length: 4 } as _, i (i)}
                            <article class={["story", i === 0 && "lead"]}>
                                <div class="story-btn">
                                    <div class="story-emblem"><Skeleton w={26} h={26} r={999} /></div>
                                    <div class="story-body">
                                        <div class="story-hl"><Skeleton w="92%" /><Skeleton w="70%" /></div>
                                        <div class="story-foot"><Skeleton w="9em" /></div>
                                    </div>
                                </div>
                            </article>
                        {/each}
                    </div>
                {/if}
                {#each shownHeadlines as story, i (story.id)}
                    <article
                        class={["story", i === 0 && "lead"]}
                        style:--story-accent={moodAccent(story.mood)}
                        in:arrive
                    >
                        <button type="button" class="row story-btn" onclick={() => onopen(story.id)}>
                            <div class="story-emblem">
                                <AssetBadge symbol={story.symbol} market={story.market} size={26} />
                            </div>
                            <div class="story-body">
                                <div class="story-hl">{story.title}</div>
                                <div class="story-foot">
                                    <span class="story-by">
                                        <b>{story.symbol}</b>
                                        <span class="story-sep">·</span>
                                        <span class="truncate">{story.source}</span>
                                        <span class="story-sep">·</span>
                                        <span>{formatRelativeTime(story.publishedAt, nowMs)}</span>
                                    </span>
                                    <span class={["story-mood", story.mood]}>
                                        <Icon name={moodIcon(story.mood)} size={12} />
                                        <span>{moodLabel(story.mood)}</span>
                                    </span>
                                </div>
                            </div>
                        </button>
                    </article>
                {:else}
                    {#if newsFilter !== "All"}
                        <p class="news-empty">No {newsFilter.toLowerCase()} headlines right now</p>
                    {/if}
                {/each}
            </div>
            {#if newsRail.thumbHeight > 0}
                <div class="scroll-rail" aria-hidden="true">
                    <div
                        class={["scroll-thumb", newsRail.scrolling && "active"]}
                        style:height="{newsRail.thumbHeight}px"
                        style:transform="translateY({newsRail.thumbTop}px)"
                    ></div>
                </div>
            {/if}
        </div>
    </section>

    <section class="carved sent-pane" style:--sent-wash={bandColor} aria-label="Market sentiment">
        <CardHead title="Market sentiment"><span>Tone by Wisp</span></CardHead>

        <div
            class="gauge-wrap"
            role={gaugePending ? "status" : undefined}
            aria-label={gaugePending ? "Loading sentiment" : undefined}
        >
            {#if gaugePending}
                <Skeleton w={264} h={128} r="132px 132px 0 0" />
            {:else}
                <svg width="264" height="128" viewBox="0 0 264 128" class="gauge-svg" aria-hidden="true">
                    <defs>
                        <linearGradient id="{uid}-arc" x1="0%" y1="50%" x2="100%" y2="50%">
                            <stop offset="0%" stop-color="var(--fin-down)" />
                            <stop offset="30%" stop-color="var(--fin-fear-warm)" />
                            <stop offset="50%" stop-color="var(--ink-muted)" />
                            <stop offset="72%" stop-color="var(--fin-greed-warm)" />
                            <stop offset="100%" stop-color="var(--fin-up)" />
                        </linearGradient>
                    </defs>
                    <path
                        d="M {gauge.cx - gauge.r} {gauge.cy} A {gauge.r} {gauge.r} 0 0 1 {gauge.cx +
                        gauge.r} {gauge.cy}"
                        fill="none"
                        stroke="var(--ink)"
                        stroke-opacity={light.current ? 0.08 : 0.09}
                        stroke-width="13"
                        stroke-linecap="round"
                    />
                    <path
                        d="M {gauge.cx - gauge.r} {gauge.cy} A {gauge.r} {gauge.r} 0 0 1 {gauge.cx +
                        gauge.r} {gauge.cy}"
                        fill="none"
                        stroke="url(#{uid}-arc)"
                        stroke-opacity={light.current ? 0.85 : 0.88}
                        stroke-width="9"
                        stroke-linecap="round"
                    />
                    {#each gauge.ticks as t (t.x1 + t.y1)}
                        <line
                            x1={t.x1}
                            y1={t.y1}
                            x2={t.x2}
                            y2={t.y2}
                            stroke="var(--ink-muted)"
                            stroke-opacity="0.34"
                            stroke-width="1.2"
                            stroke-linecap="round"
                        />
                    {/each}
                    <circle
                        cx={gauge.px.toFixed(1)}
                        cy={gauge.py.toFixed(1)}
                        r="7.5"
                        fill="var(--glass-fallback)"
                        stroke={bandColor}
                        stroke-width="2.6"
                    />
                    <circle cx={gauge.px.toFixed(1)} cy={gauge.py.toFixed(1)} r="2.6" fill={bandColor} />
                    <text x={gauge.cx} y={gauge.cy - 16} text-anchor="middle" class="gauge-score" fill="var(--ink)">
                        {sentiment.score}
                    </text>
                    <text x={gauge.cx} y={gauge.cy + 4} text-anchor="middle" class="gauge-band" fill={bandColor}>
                        {sentimentLabel(sentiment.score)}
                    </text>
                    <text
                        x={gauge.cx - gauge.r}
                        y={gauge.cy + 17}
                        text-anchor="middle"
                        class="gauge-end"
                        fill="var(--ink-muted)"
                    >
                        Fear
                    </text>
                    <text
                        x={gauge.cx + gauge.r}
                        y={gauge.cy + 17}
                        text-anchor="middle"
                        class="gauge-end"
                        fill="var(--ink-muted)"
                    >
                        Greed
                    </text>
                </svg>
            {/if}
        </div>

        <div class="sub-meters">
            {#each
                [
                    { label: "Equities", score: sentiment.equities },
                    { label: "Crypto", score: sentiment.crypto },
                ] as m (m.label)
            }
                {const mBand = $derived(m.score !== null ? sentimentBand(m.score) : "neutral")}
                <div class="meter-card">
                    <div class="meter-top">
                        <span>{m.label}</span>
                        <span class={["meter-val", mBand]}>
                            {#if gaugePending}<Skeleton w="2ch" />{:else}{m.score ?? "—"}{/if}
                        </span>
                    </div>
                    <div class="meter-bar">
                        {#if m.score !== null}
                            <span class="meter-notch" style:left="{Math.max(0, Math.min(100, m.score))}%"></span>
                        {/if}
                    </div>
                </div>
            {/each}
        </div>

        <footer class="sent-foot">
            <div class="stat-cell">
                <span class="stat-k">Yesterday</span>
                <span class="stat-v">
                    {#if gaugePending}<Skeleton w="2ch" />{:else}{sentiment.yesterday ?? "—"}{/if}
                </span>
            </div>
            <div class="stat-cell">
                <span class="stat-k">Last week</span>
                <span class="stat-v">
                    {#if gaugePending}<Skeleton w="2ch" />{:else}{sentiment.lastWeek ?? "—"}{/if}
                </span>
            </div>
            <div class="stat-cell">
                <span class="stat-k">VIX</span>
                <span class="stat-v">{vixText}</span>
            </div>
        </footer>
    </section>
</div>

<style>
    .sent-split {
        flex: 1;
        min-height: 0;
        height: 292px;
        display: grid;
        grid-template-columns: 336px minmax(0, 1fr);
        gap: 12px;
    }

    .news-folio {
        position: relative;
        overflow: hidden;
        height: 292px;
        padding: 16px;
        display: flex;
        flex-direction: column;
    }

    .news-folio::before {
        content: "";
        position: absolute;
        inset: 0;
        pointer-events: none;
        background:
            radial-gradient(76% 54% at 14% 6%, color-mix(in oklab, var(--accent) 9.5%, transparent), transparent 72%),
            radial-gradient(60% 48% at 92% 96%, color-mix(in oklab, var(--fin-up) 6%, transparent), transparent 74%);
    }

    .news-folio > * {
        position: relative;
        z-index: 1;
    }

    .news-head {
        padding-bottom: 12px;
        flex: none;
        position: relative;
    }

    .news-head::after {
        content: "";
        position: absolute;
        left: 0;
        right: 0;
        bottom: 0;
        height: 1px;
        background: linear-gradient(
            90deg,
            color-mix(in oklab, var(--accent) 26%, var(--card-edge)) 0%,
            var(--card-edge) 72%,
            transparent 100%
        );
    }

    .news-empty {
        padding: 16px 4px;
        font: 400 var(--t-xs)/1.3 var(--font-sans);
        color: var(--ink-muted);
    }

    .news-scroll-wrap {
        position: relative;
        flex: 1;
        min-height: 0;
        overflow: hidden;
    }

    .news-list {
        height: 100%;
        overflow-y: auto;
        scrollbar-width: none;
        display: flex;
        flex-direction: column;
        padding-right: 12px;
    }

    .news-list::-webkit-scrollbar {
        display: none;
    }

    .news-scroll-wrap.has-more .news-list {
        mask-image: linear-gradient(to bottom, black 0%, black 72%, transparent 97%);
    }

    .scroll-rail {
        position: absolute;
        top: 10px;
        right: 0;
        bottom: 8px;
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

    .story {
        position: relative;
        padding-left: 12px;
    }

    .story::before {
        content: "";
        position: absolute;
        left: 0;
        top: 18px;
        bottom: 18px;
        width: 2px;
        border-radius: 999px;
        background: var(--story-accent, var(--ink-muted));
        opacity: 0.58;
    }

    .story.lead::before {
        opacity: 0.92;
    }

    .story + .story::after {
        content: "";
        position: absolute;
        left: 0;
        right: 4px;
        top: 0;
        height: 1px;
        background: linear-gradient(
            90deg,
            transparent 0%,
            var(--card-edge) 10%,
            var(--card-edge) 88%,
            transparent 100%
        );
    }

    .story-btn {
        width: 100%;
        text-align: left;
        display: grid;
        grid-template-columns: 26px minmax(0, 1fr);
        gap: 12px;
        align-items: center;
        padding: 12px 8px;
        cursor: pointer;
        border-radius: 12px;
    }

    .story-btn:focus-visible {
        background: color-mix(in oklab, var(--ink) 10%, transparent);
    }

    @media (hover: hover) {
        .story-btn:hover {
            background: color-mix(in oklab, var(--ink) 10%, transparent);
        }
    }

    .story-emblem {
        display: grid;
        place-items: center;
    }

    .story-body {
        min-width: 0;
        display: flex;
        flex-direction: column;
        justify-content: center;
        gap: 8px;
    }

    .story-hl {
        font: 430 var(--t-xs)/1.36 var(--font-sans);
        color: var(--ink);
        letter-spacing: 0;
        display: -webkit-box;
        -webkit-line-clamp: 2;
        line-clamp: 2;
        -webkit-box-orient: vertical;
        overflow: hidden;
    }

    .story.lead .story-hl {
        font: 510 var(--t-sm)/1.32 var(--font-display);
        letter-spacing: 0;
    }

    .story-foot {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 8px;
        height: 15px;
        font: 400 var(--t-xs)/1 var(--font-sans);
        color: var(--ink-muted);
    }

    .story-by {
        display: inline-flex;
        align-items: center;
        gap: 4px;
        min-width: 0;
        white-space: nowrap;
        line-height: 1;
    }

    .story-by b {
        font-family: var(--font-sans);
        font-weight: 600;
        color: var(--ink-soft);
        letter-spacing: 0.01em;
    }

    .story-sep {
        opacity: 0.45;
        line-height: 1;
    }

    .story-mood {
        display: inline-flex;
        align-items: center;
        gap: 4px;
        font: 500 var(--t-xs)/1 var(--font-sans);
        white-space: nowrap;
        flex: none;
    }

    .story-mood.up {
        color: var(--fin-up);
    }

    .story-mood.flat {
        color: var(--ink-muted);
    }

    .story-mood.down {
        color: var(--fin-down);
    }

    .sent-pane {
        padding: 16px;
        height: 292px;
        display: flex;
        flex-direction: column;
        justify-content: space-between;
        position: relative;
        overflow: hidden;
    }

    .sent-pane::before {
        content: "";
        position: absolute;
        inset: 0;
        pointer-events: none;
        background: radial-gradient(
            75% 65% at 50% 34%,
            color-mix(in oklab, var(--sent-wash, var(--fin-up)) 12%, transparent),
            transparent 72%
        );
    }

    .sent-pane > * {
        position: relative;
        z-index: 1;
    }

    .gauge-wrap {
        display: flex;
        justify-content: center;
        margin: -2px 0 -4px;
    }

    .gauge-svg {
        display: block;
        overflow: visible;
    }

    .gauge-score {
        font-family: var(--font-display);
        font-size: var(--t-xl);
        font-weight: 500;
        font-variant-numeric: tabular-nums;
    }

    .gauge-band {
        font-family: var(--font-display);
        font-size: var(--t-sm);
        font-weight: 550;
    }

    .gauge-end {
        font-family: var(--font-sans);
        font-size: var(--t-xs);
    }

    .sub-meters {
        display: grid;
        grid-template-columns: 1fr 1fr;
        gap: 8px;
    }

    .meter-card {
        padding: 8px 12px;
        border-radius: 10px;
        corner-shape: superellipse(1.3);
        background: color-mix(in oklab, var(--ink) 3.4%, transparent);
        box-shadow: inset 0 0 0 1px var(--card-edge);
        display: flex;
        flex-direction: column;
        gap: 8px;
    }

    @media (prefers-color-scheme: light) {
        .meter-card {
            background: color-mix(in oklab, white 48%, transparent);
        }
    }

    .meter-top {
        display: flex;
        align-items: baseline;
        justify-content: space-between;
        font: 500 var(--t-xs)/1 var(--font-sans);
        color: var(--ink-soft);
    }

    .meter-val {
        font: 600 var(--t-xs)/1 var(--font-sans);
        font-variant-numeric: tabular-nums;
        color: var(--ink);
    }

    .meter-val.greed {
        color: var(--fin-up);
    }

    .meter-val.fear {
        color: var(--fin-down);
    }

    .meter-bar {
        position: relative;
        height: 4px;
        border-radius: 999px;
        background: linear-gradient(
            90deg,
            color-mix(in oklab, var(--fin-down) 65%, transparent) 0%,
            color-mix(in oklab, var(--ink-muted) 40%, transparent) 48%,
            color-mix(in oklab, var(--fin-up) 82%, transparent) 100%
        );
    }

    .meter-notch {
        position: absolute;
        top: 50%;
        width: 2px;
        height: 12px;
        border-radius: 999px;
        transform: translate(-50%, -50%);
        background: var(--ink);
    }

    .sent-foot {
        display: grid;
        grid-template-columns: repeat(3, 1fr);
        gap: 8px;
        padding-top: 12px;
        border-top: 1px solid var(--card-edge);
    }

    .stat-cell {
        display: flex;
        flex-direction: column;
        gap: 4px;
    }

    .stat-k {
        font: 400 var(--t-xs)/1 var(--font-sans);
        color: var(--ink-muted);
    }

    .stat-v {
        font: 500 var(--t-xs)/1 var(--font-sans);
        font-variant-numeric: tabular-nums;
        color: var(--ink);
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
