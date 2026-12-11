import { test } from "node:test";
import assert from "node:assert/strict";
import { ASSET_LOGOS, logoFor } from "../../../../src/lib/modules/financeLogos.ts";

test("logoFor resolves known symbols in both dark and day palettes", () => {
    const dark = logoFor(" nvda ", "dark");
    assert.equal(dark.svg, ASSET_LOGOS.NVDA.svg);
    assert.equal(dark.monogram, null);
    assert.equal(dark.tone, ASSET_LOGOS.NVDA.dark.tone);

    const day = logoFor("btc", "day");
    assert.equal(day.tone, ASSET_LOGOS.BTC.day.tone);
    assert.equal(day.ink, ASSET_LOGOS.BTC.day.ink);
});

test("logoFor falls back to a two-letter monogram or question mark for unknown symbols", () => {
    const unknown = logoFor("acme-x", "dark");
    assert.equal(unknown.svg, null);
    assert.equal(unknown.monogram, "AC");
    assert.equal(unknown.tone, "var(--accent)");

    const punctuationOnly = logoFor("---", "day");
    assert.equal(punctuationOnly.monogram, "?");
});
