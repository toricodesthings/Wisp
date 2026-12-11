import { test } from "node:test";
import assert from "node:assert/strict";
import {
    computeScrubIndex,
    convertCandles,
    convertible,
    convertQuotePrice,
    applyQuoteTicks,
    diffFlipDigits,
    downsampleCandles,
    downsamplePoints,
    hasPrice,
    formatAge,
    formatAssetPrice,
    fxPair,
    isStale,
    matchAssets,
    normalizeMinor,
    parseCache,
    predictDropSlot,
    recordRecent,
    sentimentBand,
    STALE_AFTER_MS,
    isOfKind,
    withLivePrice,
    withSessionOpen,
} from "../../../../src/lib/modules/finance.ts";
import { FIXTURE_QUOTES } from "../../../../src/lib/modules/financeFixtures.ts";
import { logoFor } from "../../../../src/lib/modules/financeLogos.ts";

test("diffFlipDigits anchors unchanged leading characters and rolls changed digits", () => {
    const slots = diffFlipDigits("$142.81", "$142.84", "up");
    assert.deepEqual(
        slots.map((s) => [s.char, s.rolling, s.prev ?? null, s.dir ?? null]),
        [
            ["$", false, null, null],
            ["1", false, null, null],
            ["4", false, null, null],
            ["2", false, null, null],
            [".", false, null, null],
            ["8", false, null, null],
            ["4", true, "1", "up"],
        ],
    );
    const flat = diffFlipDigits("$142.81", "$142.84", "flat");
    assert.ok(flat.every((s) => !s.rolling));
});

test("predictDropSlot uses velocity lead and 20% hysteresis without flickering on seams", () => {
    const rects = [
        { x: 0, y: 0, w: 200, h: 44 },
        { x: 208, y: 0, w: 200, h: 44 },
        { x: 416, y: 0, w: 200, h: 44 },
    ];
    // Barely past the boundary (<20% of 200 = 40px) stays on slot 0
    assert.equal(predictDropSlot({ x: 220, y: 22 }, { vx: 0, vy: 0 }, rects, 0), 0);
    // Past 20% penetration switches to slot 1
    assert.equal(predictDropSlot({ x: 260, y: 22 }, { vx: 0, vy: 0 }, rects, 0), 1);
    // Positive velocity projects forward 45ms and crosses hysteresis
    assert.equal(predictDropSlot({ x: 210, y: 22 }, { vx: 1.0, vy: 0 }, rects, 0), 1);
});

test("recordRecent moves to front, dedupes, and caps at 5", () => {
    let recent: string[] = [];
    for (const s of ["NVDA", "BTC", "AAPL", "ETH", "SOL", "MSFT"]) {
        recent = recordRecent(recent, s);
    }
    assert.deepEqual(recent, ["MSFT", "SOL", "ETH", "AAPL", "BTC"]);
    recent = recordRecent(recent, "ETH");
    assert.deepEqual(recent, ["ETH", "MSFT", "SOL", "AAPL", "BTC"]);
});

test("matchAssets ranks symbol prefix before name contains", () => {
    const hits = matchAssets(FIXTURE_QUOTES, "so");
    assert.equal(hits[0]?.symbol, "SOL");
    const msft = matchAssets(FIXTURE_QUOTES, "micro");
    assert.equal(msft[0]?.symbol, "MSFT");
});

test("sentimentBand, formatAge, and computeScrubIndex cover edge cases", () => {
    assert.equal(sentimentBand(44), "fear");
    assert.equal(sentimentBand(45), "neutral");
    assert.equal(sentimentBand(55), "neutral");
    assert.equal(sentimentBand(56), "greed");

    assert.equal(formatAge(40), "Updated 40s ago");
    assert.equal(formatAge(18 * 60), "Updated 18m ago");
    assert.equal(formatAge(2 * 3600), "Updated 2h ago");

    assert.equal(computeScrubIndex(0, 10, 100, 11), 0);
    assert.equal(computeScrubIndex(60, 10, 100, 11), 5);
    assert.equal(computeScrubIndex(999, 10, 100, 11), 10);
});

test("logoFor returns bespoke SVG for known assets and accent monogram for unknown tickers", () => {
    const nvda = logoFor("NVDA", "dark");
    assert.ok(nvda.svg);
    assert.equal(nvda.monogram, null);

    const custom = logoFor("PLTR", "dark");
    assert.equal(custom.svg, null);
    assert.equal(custom.monogram, "PL");
    assert.equal(custom.tone, "var(--accent)");
});

test("currency conversion normalises minor units, converts via FX, skips bonds/indices, and falls back when rate missing", () => {
    const vod = normalizeMinor(103.95, "GBp");
    assert.equal(vod.currency, "GBP");
    assert.equal(formatAssetPrice(vod.price, vod.currency, "stock"), "£1.04");

    assert.equal(fxPair("USD", "CAD"), "USDCAD=X");
    assert.equal(fxPair("USD", "USD"), null);

    const cad = convertQuotePrice(100, { market: "stock", instrumentType: "EQUITY", currency: "USD" }, "CAD", {
        "USDCAD=X": 1.4255,
    });
    assert.equal(cad.currency, "CAD");
    assert.ok(Math.abs(cad.price - 142.55) < 1e-6);

    assert.equal(convertible({ market: "bond", instrumentType: "INDEX", currency: "" }), false);
    assert.equal(convertible({ market: "stock", instrumentType: "INDEX", currency: "USD" }), false);

    const bond = convertQuotePrice(4.936, { market: "bond", instrumentType: "INDEX", currency: "USD" }, "CAD", {
        "USDCAD=X": 1.4255,
    });
    assert.equal(bond.price, 4.936);
    assert.equal(formatAssetPrice(bond.price, "", "bond"), "4.936%");

    assert.equal(formatAssetPrice(15420.8, "JPY", "stock"), "¥15,421");

    const missingFx = convertQuotePrice(100, { market: "stock", instrumentType: "EQUITY", currency: "USD" }, "EUR", {});
    assert.equal(missingFx.currency, "USD");
    assert.equal(missingFx.price, 100);
});

test("parseCache rejects malformed shapes and isStale derives from fetchedAt, not marketTime", () => {
    assert.equal(parseCache(null), null);
    assert.equal(parseCache("not-json"), null);
    assert.equal(parseCache(JSON.stringify({ fetchedAt: "bad", quotes: {} })), null);
    assert.equal(parseCache(JSON.stringify({ fetchedAt: 1000, quotes: [] })), null);

    const good = parseCache(
        JSON.stringify({
            fetchedAt: 1_000_000,
            quotes: {
                NVDA: {
                    symbol: "NVDA",
                    price: 142.8,
                    prevClose: 139.4,
                    currency: "USD",
                    market: "stock",
                    marketTime: 0,
                },
                BAD: { symbol: "BAD", price: "nope" },
            },
        }),
    );
    assert.ok(good);
    assert.ok(good.quotes.NVDA);
    assert.equal(good.quotes.BAD, undefined);

    const now = 2_000_000;
    assert.equal(isStale(now - 30_000, now, 0), false);
    assert.equal(isStale(now - STALE_AFTER_MS - 1, now, 0), true);
    assert.equal(isStale(now - 10_000, now, 3), true);
});

test("withSessionOpen keeps the same quotes object when the session state is unchanged", () => {
    const q = FIXTURE_QUOTES[0];
    const quotes = { [q.symbol]: q };
    assert.equal(withSessionOpen(quotes, q.symbol, q.open), quotes);
    assert.equal(withSessionOpen(quotes, "NOPE", !q.open), quotes);
    const flipped = withSessionOpen(quotes, q.symbol, !q.open);
    assert.notEqual(flipped, quotes);
    assert.equal(flipped[q.symbol].open, !q.open);
});

test("convertCandles scales OHLC values to match target currency and minor-unit normalization", () => {
    const raw = [{ t: 1000, o: 100, h: 110, l: 90, c: 105 }];
    const jpy = convertCandles(raw, { market: "stock", currency: "USD" }, "JPY", { "USDJPY=X": 150 });
    assert.deepEqual(jpy, [{ t: 1000, o: 15000, h: 16500, l: 13500, c: 15750 }]);

    const gbp = convertCandles(raw, { market: "stock", currency: "GBp" }, "GBP", {});
    assert.deepEqual(gbp, [{ t: 1000, o: 1, h: 1.1, l: 0.9, c: 1.05 }]);

    const bond = convertCandles(raw, { market: "bond", currency: "" }, "EUR", { "USDEUR=X": 0.9 });
    assert.deepEqual(bond, raw);
});

test("formatAssetPrice keeps four significant digits below one", () => {
    assert.equal(formatAssetPrice(0.5234, "USD", "crypto"), "$0.5234");
    assert.equal(formatAssetPrice(0.00001234, "USD", "crypto"), "$0.00001234");
});

test("withLivePrice moves the last candle to the live price", () => {
    const candles = [
        { t: 1, o: 10, h: 12, l: 9, c: 11 },
        { t: 2, o: 11, h: 12, l: 10.5, c: 11.5 },
    ];
    assert.deepEqual(withLivePrice(candles, 13).at(-1), { t: 2, o: 11, h: 13, l: 10.5, c: 13 });
    assert.deepEqual(withLivePrice(candles, 10).at(-1), { t: 2, o: 11, h: 12, l: 10, c: 10 });
    assert.equal(withLivePrice(candles, Number.NaN), candles);
    assert.deepEqual(withLivePrice([], 5), []);
});

test("isOfKind puts every non-crypto market under stocks", () => {
    assert.equal(isOfKind("metal", "stocks"), true);
    assert.equal(isOfKind("bond", "stocks"), true);
    assert.equal(isOfKind("crypto", "stocks"), false);
    assert.equal(isOfKind("crypto", "crypto"), true);
    assert.equal(isOfKind("stock", "crypto"), false);
    assert.equal(isOfKind("crypto", "all"), true);
});

test("hasPrice is true for any finite price, zero included", () => {
    assert.equal(hasPrice({ price: 0 }), true);
    assert.equal(hasPrice({ price: 12.5 }), true);
    assert.equal(hasPrice({ price: Number.NaN }), false);
    assert.equal(hasPrice({ price: Infinity }), false);
});

test("streamed prices move only the price of known quotes", () => {
    const base = { ...FIXTURE_QUOTES[0], spark: [1, 2, 3], dayHigh: 10, dayLow: 5 };
    const quotes = { [base.symbol]: base };
    const next = applyQuoteTicks(quotes, { [base.symbol]: 7.5, UNKNOWN: 1 });
    assert.deepEqual(next[base.symbol], { ...base, price: 7.5 });
    assert.equal(Object.keys(next).length, 1);
    assert.equal(applyQuoteTicks(quotes, {}), quotes);
    assert.equal(applyQuoteTicks(quotes, { [base.symbol]: base.price }), quotes);
});

const walk = (n: number) =>
    Array.from({ length: n }, (_, i) => {
        const c = 100 + Math.sin(i / 37) * 20 + (i % 7);
        return { t: i * 60_000, o: c - 1, h: c + 2 + (i % 5), l: c - 2 - (i % 3), c };
    });

test("downsampleCandles keeps the overall open, close, high and low", () => {
    const raw = walk(1440);
    const out = downsampleCandles(raw, 120);
    assert.equal(out.length, 120);
    assert.equal(out[0].o, raw[0].o);
    assert.equal(out.at(-1)!.c, raw.at(-1)!.c);
    assert.equal(Math.max(...out.map((c) => c.h)), Math.max(...raw.map((c) => c.h)));
    assert.equal(Math.min(...out.map((c) => c.l)), Math.min(...raw.map((c) => c.l)));
    assert.equal(downsampleCandles(raw.slice(0, 50), 120).length, 50);
});

test("downsamplePoints keeps the endpoints and the closing extremes", () => {
    const raw = walk(1440);
    const out = downsamplePoints(raw, 240);
    assert.ok(out.length >= 240 && out.length <= 242);
    assert.deepEqual([out[0], out.at(-1)], [raw[0], raw.at(-1)]);
    assert.equal(Math.max(...out.map((c) => c.c)), Math.max(...raw.map((c) => c.c)));
    assert.equal(Math.min(...out.map((c) => c.c)), Math.min(...raw.map((c) => c.c)));
    assert.ok(out.every((c, i) => i === 0 || c.t > out[i - 1].t));
});
