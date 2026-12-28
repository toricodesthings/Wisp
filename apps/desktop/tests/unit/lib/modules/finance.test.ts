import { test } from "node:test";
import assert from "node:assert/strict";
import {
    CHARTS_KEPT,
    computeScrubIndex,
    convertCandles,
    convertible,
    convertQuotePrice,
    applyQuoteTicks,
    diffFlipDigits,
    displaySymbolFor,
    downsampleCandles,
    downsamplePoints,
    hasPrice,
    formatAge,
    formatAssetPrice,
    formatAxisTime,
    formatRelativeTime,
    formatScrubTime,
    formatSignedDelta,
    formatSignedPct,
    fxPair,
    isStale,
    keepChart,
    matchAssets,
    metaFor,
    normalizeMinor,
    parseCache,
    predictDropSlot,
    recordRecent,
    sentimentBand,
    sentimentLabel,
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
    assert.equal(predictDropSlot({ x: 220, y: 22 }, { vx: 0, vy: 0 }, rects, 0), 0);
    assert.equal(predictDropSlot({ x: 260, y: 22 }, { vx: 0, vy: 0 }, rects, 0), 1);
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

test("displaySymbolFor, formatRelativeTime, sentimentLabel, and vertical drop slots", () => {
    assert.equal(displaySymbolFor("BTC-USD"), "BTC");
    assert.equal(displaySymbolFor("DOGE-USD"), "DOGE");
    assert.equal(displaySymbolFor("NVDA"), "NVDA");

    const now = 1_700_000_000_000;
    assert.equal(formatRelativeTime(now - 10_000, now), "now");
    assert.equal(formatRelativeTime(now - 5 * 60_000, now), "5m");
    assert.equal(formatRelativeTime(now - 3 * 3_600_000, now), "3h");
    assert.equal(formatRelativeTime(now - 2 * 86_400_000, now), "2d");

    assert.equal(sentimentLabel(20), "Fear");
    assert.equal(sentimentLabel(50), "Neutral");
    assert.equal(sentimentLabel(80), "Greed");

    const grid = [
        { x: 0, y: 0, w: 100, h: 100 },
        { x: 0, y: 120, w: 100, h: 100 },
    ];
    assert.equal(predictDropSlot({ x: 50, y: 125 }, { vx: 0, vy: 0 }, grid, 0), 0);
    assert.equal(predictDropSlot({ x: 50, y: 160 }, { vx: 0, vy: 0 }, grid, 0), 1);
    assert.equal(predictDropSlot({ x: 50, y: 95 }, { vx: 0, vy: 0 }, grid, 1), 1);
    assert.equal(predictDropSlot({ x: 50, y: 40 }, { vx: 0, vy: 0 }, grid, 1), 0);
});

test("formatAssetPrice fallback, formatSignedDelta, formatSignedPct, and axis/scrub time formatters", () => {
    assert.equal(formatAssetPrice(Number.NaN, "USD", "stock"), "—");
    assert.equal(formatAssetPrice(10, "", "stock"), "10.00");
    assert.equal(formatAssetPrice(10, "BAD_CUR", "stock"), "BAD_CUR 10.00");
    assert.equal(formatAssetPrice(0.01234, "USD", "crypto"), "$0.01234");
    assert.equal(formatAssetPrice(150, "JPY", "stock"), "¥150");

    assert.equal(formatSignedDelta(Number.NaN, "USD", "stock"), "—");
    assert.equal(formatSignedDelta(1.25, "USD", "stock"), "+1.25");
    assert.equal(formatSignedDelta(-0.5, "USD", "stock"), "−0.5000");
    assert.equal(formatSignedDelta(0, "USD", "stock"), "0.00");
    assert.equal(formatSignedDelta(0.125, "USD", "bond"), "+0.125");

    assert.equal(formatSignedPct(Number.NaN, 100, "stock"), "—");
    assert.equal(formatSignedPct(105, 100, "stock"), "+5.00%");
    assert.equal(formatSignedPct(95, 100, "stock"), "−5.00%");
    assert.equal(formatSignedPct(100, 0, "stock"), "0.00%");
    assert.equal(formatSignedPct(4.25, 4.2, "bond"), "+5.0 bp");

    const tsTop = new Date(2026, 5, 15, 14, 0).getTime();
    const tsMid = new Date(2026, 5, 15, 9, 30).getTime();
    assert.equal(formatAxisTime(tsTop, "1D"), "2 pm");
    assert.equal(formatAxisTime(tsMid, "1H"), "9:30");
    assert.ok(formatAxisTime(tsTop, "1M").includes("Jun"));
    assert.ok(formatAxisTime(tsTop, "1Y").includes("26"));

    assert.equal(formatScrubTime(tsTop, "4H"), "2:00 pm");
    assert.ok(formatScrubTime(tsTop, "1W").includes("2026"));

    assert.equal(metaFor("NVDA")?.symbol, "NVDA");
    assert.equal(metaFor("UNKNOWN"), undefined);
});

test("parseCache, applyQuoteTicks, and convertible/fxPair handle edge inputs", () => {
    assert.equal(parseCache(null), null);
    assert.equal(parseCache("{bad"), null);
    assert.equal(parseCache("123"), null);
    assert.equal(parseCache(JSON.stringify({ quotes: "bad" })), null);

    assert.equal(parseCache(JSON.stringify({ quotes: {}, fx: "bad", fetchedAt: "no" })), null);
    assert.deepEqual(parseCache(JSON.stringify({ quotes: {}, fetchedAt: 100 })), {
        quotes: {},
        fetchedAt: 100,
    });

    const base = { NVDA: FIXTURE_QUOTES[0] };
    assert.equal(applyQuoteTicks(base, []), base);
    assert.equal(applyQuoteTicks(base, [{ symbol: "MISSING", price: 10, marketTime: 1 }]), base);
    assert.equal(applyQuoteTicks(base, [{ symbol: "NVDA", price: Number.NaN, marketTime: 1 }]), base);

    assert.equal(convertible("bond", "USD", "CAD"), false);
    assert.equal(convertible("stock", "USD", "USD"), false);
    assert.equal(convertible("stock", "", "CAD"), false);
    assert.equal(fxPair("USD", "USD"), null);
    assert.equal(fxPair("USD", "CAD"), "USDCAD=X");
});

test("finance helpers cover edge branches for scrub, stale, flip, session open, live price, and downsampling", () => {
    assert.equal(computeScrubIndex(50, 0, 0, 10), 0);
    assert.equal(computeScrubIndex(50, 0, 100, 1), 0);
    assert.equal(isStale(null, 1000), true);
    assert.equal(isStale(1000, 1000, 3), true);
    assert.equal(isStale(1000, 1000 + STALE_AFTER_MS + 1), true);
    assert.equal(isStale(1000, 1000, 0), false);

    assert.equal(
        diffFlipDigits("", "10", "up").every((s) => !s.rolling),
        true,
    );
    assert.equal(
        diffFlipDigits("10", "10", "up").every((s) => !s.rolling),
        true,
    );
    assert.equal(
        diffFlipDigits("10", "12", "flat").every((s) => !s.rolling),
        true,
    );
    assert.equal(
        diffFlipDigits("9", "10", "up").some((s) => s.rolling),
        true,
    );

    const base = { NVDA: FIXTURE_QUOTES[0] };
    assert.equal(withSessionOpen(base, "MISSING", true), base);
    assert.equal(withSessionOpen(base, "NVDA", FIXTURE_QUOTES[0].open), base);
    assert.notEqual(withSessionOpen(base, "NVDA", !FIXTURE_QUOTES[0].open), base);

    assert.deepEqual(withLivePrice([], Number.NaN), []);
    assert.deepEqual(downsampleCandles([], 10), []);
    assert.deepEqual(downsamplePoints([], 10), []);
    assert.deepEqual(normalizeMinor(100, "GBp"), { price: 1, currency: "GBP" });
    assert.deepEqual(normalizeMinor(100, "USD"), { price: 100, currency: "USD" });
    assert.equal(convertQuotePrice(100, "USD", "CAD", {}).price, 100);
    assert.deepEqual(convertCandles([], "USD", "CAD", {}), []);
    assert.equal(formatAge(30), "Updated 30s ago");
    assert.equal(formatAge(120), "Updated 2m ago");
    assert.equal(formatAge(7200), "Updated 2h ago");
    assert.equal(isOfKind(FIXTURE_QUOTES[0], "all"), true);
    assert.equal(hasPrice({ price: 1 }), true);
    assert.equal(hasPrice({ price: Number.NaN }), false);
    assert.deepEqual(recordRecent(["A", "B"], "A", 2), ["A", "B"]);
    assert.equal(matchAssets(FIXTURE_QUOTES, "").length, 0);
});

test("keepChart holds the newest charts and never drops the one being stored", () => {
    const series = (open: boolean) => ({ candles: [], open });
    let charts: ReturnType<typeof keepChart> = {};
    for (let i = 0; i < CHARTS_KEPT + 3; i++) charts = keepChart(charts, `S${i}:1D`, series(true));
    assert.equal(Object.keys(charts).length, CHARTS_KEPT);
    assert.ok(!("S2:1D" in charts) && "S3:1D" in charts);

    charts = keepChart(charts, "S3:1D", series(false));
    assert.equal(Object.keys(charts).length, CHARTS_KEPT);
    charts = keepChart(charts, "NEW:1D", series(true));
    assert.equal(charts["S3:1D"].open, false, "a refreshed chart counts as new");
    assert.ok(!("S4:1D" in charts));
});
