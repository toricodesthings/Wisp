import { test } from "node:test";
import assert from "node:assert/strict";
import type { AssetQuote } from "../../../../src/lib/modules/finance.ts";
import {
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
    const flat = buildFixtureCandles([50, 50], 50, "1H");
    assert.ok(flat[0].h > 50);
    assert.ok(flat[0].l < 50);
});

test("the preview source sends every quote on watch, then moves one price a tick", async (t) => {
    let tick = () => {};
    const real = { window: globalThis.window, clearInterval: globalThis.clearInterval };
    const window = { setInterval: (fn: () => void) => ((tick = fn), 1) };
    Object.assign(globalThis, { window, clearInterval: () => {} });
    t.after(() => Object.assign(globalThis, real));

    const source = createFixtureSource();
    const sent: Record<string, AssetQuote>[] = [];
    source.onQuotes((quotes) => sent.push(quotes));
    await source.watch([], "USD");
    assert.equal(sent.length, 0);
    await source.watch(["NVDA", "BTC"], "USD");
    assert.equal(Object.keys(sent[0]).length, FIXTURE_QUOTES.length);

    tick();
    const [[symbol, moved]] = Object.entries(sent[1]);
    assert.notEqual(moved.price, sent[0][symbol].price);
    assert.equal(moved.spark.at(-1), moved.price);
    assert.equal((await source.search("NVDA"))[0].symbol, "NVDA");
    assert.equal((await source.chart("AAPL", "1W")).candles.at(-1)?.c, FIXTURE_MAP.AAPL.spark.at(-1));
});
