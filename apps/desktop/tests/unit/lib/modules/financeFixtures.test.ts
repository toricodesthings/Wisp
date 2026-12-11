import { test } from "node:test";
import assert from "node:assert/strict";
import {
    FIXTURE_DOMINANCE,
    FIXTURE_HEADLINES,
    FIXTURE_MAP,
    FIXTURE_QUOTES,
    buildFixtureCandles,
    createFixtureSource,
} from "../../../../src/lib/modules/financeFixtures.ts";

test("buildFixtureCandles produces OHLC points across timeframes and flat series", () => {
    const candles = buildFixtureCandles([100, 102, 101], 99, "1D");
    assert.equal(candles.length, 3);
    assert.equal(candles[0].o, 99);
    assert.equal(candles[1].o, 100);
    for (const c of candles) {
        assert.ok(c.h >= Math.max(c.o, c.c));
        assert.ok(c.l <= Math.min(c.o, c.c));
    }
    // Flat series hits span === 0 fallback
    const flat = buildFixtureCandles([50, 50], 50, "1H");
    assert.ok(flat[0].h > 50);
    assert.ok(flat[0].l < 50);
});

test("createFixtureSource emits snapshots, pulses ticks, and serves chart/search/news", async () => {
    const origWindow = globalThis.window;
    const origClear = globalThis.clearInterval;
    let tickFn: (() => void) | undefined;
    globalThis.window = {
        setInterval: (fn: () => void) => {
            tickFn = fn;
            return 42;
        },
    } as never;
    globalThis.clearInterval = (() => {}) as never;

    try {
        const src = createFixtureSource();
        const quoteEvents: number[] = [];
        const statusEvents: boolean[] = [];
        const offQuotes = src.onQuotes((q) => quoteEvents.push(Object.keys(q).length));
        const offStatus = src.onStatus((s) => statusEvents.push(s.live));

        await src.watch([]);
        assert.equal(quoteEvents.length, 0);

        await src.watch(["NVDA", "BTC"]);
        assert.equal(quoteEvents[0], FIXTURE_QUOTES.length);
        assert.equal(statusEvents[0], true);
        assert.ok(tickFn);

        // Pulse tick updates one quote and notifies handlers
        for (let i = 0; i < 6; i++) tickFn!();
        assert.ok(quoteEvents.length >= 2);

        await src.retry();
        const chart = await src.chart("NVDA", "1W");
        assert.equal(chart.candles.length, FIXTURE_MAP.NVDA.spark.length);
        const fallbackChart = await src.chart("UNKNOWN", "1M");
        assert.equal(fallbackChart.candles.length, FIXTURE_QUOTES[0].spark.length);

        const hits = await src.search("NVDA");
        assert.equal(hits[0].symbol, "NVDA");
        assert.equal(await src.btcDominance(), FIXTURE_DOMINANCE.percent);
        assert.equal(await src.sentiment(), null);
        assert.equal((await src.news()).length, FIXTURE_HEADLINES.length);
        await src.openHeadline("fx-1");
        assert.equal(
            src.onTicks?.(() => {}),
            undefined,
        );

        offQuotes();
        offStatus();
    } finally {
        globalThis.window = origWindow;
        globalThis.clearInterval = origClear;
    }
});
