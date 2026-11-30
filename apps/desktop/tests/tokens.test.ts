import { readFileSync } from "node:fs";
import { test } from "node:test";
import assert from "node:assert/strict";

const css = readFileSync(new URL("../src/app.css", import.meta.url), "utf8");
const lightIdx = css.indexOf("@media (prefers-color-scheme: light)");
const definedIn = (block: string) => new Set([...block.matchAll(/(--[a-z-]+)\s*:/g)].map((m) => m[1]));
const darkTokens = definedIn(css.slice(0, lightIdx));
const lightTokens = definedIn(css.slice(lightIdx));

const TOKENS = [
    "--ink",
    "--ink-soft",
    "--ink-muted",
    "--accent",
    "--accent-ink",
    "--accent-soft",
    "--glass-live",
    "--glass-fallback",
    "--glass-sheen",
    "--glass-edge-hi",
    "--glass-edge-lo",
    "--item",
    "--row-hover",
    "--track",
    "--shadow",
    "--lunar",
    "--wx-sun",
    "--wx-sun-top",
    "--wx-sun-low",
    "--wx-ray",
    "--wx-cloud",
    "--wx-cloud-belly",
    "--wx-wet",
    "--wx-wet-belly",
    "--wx-cloud-back",
    "--wx-rain",
    "--wx-snow",
    "--wx-moon",
    "--sky-day",
    "--sky-night",
    "--sky-dusk",
    "--sky-rim",
    "--atmos-rain",
    "--atmos-ice",
    "--atmos-snow",
    "--atmos-fog",
    "--fin-up",
    "--fin-down",
    "--fin-up-bg",
    "--fin-down-bg",
    "--fin-fear-warm",
    "--fin-greed-warm",
    "--fin-card",
    "--fin-card-hi",
    "--fin-card-rim",
    "--fin-card-edge",
];

test("every colour token is defined in both dark and light themes", () => {
    assert.ok(lightIdx > 0, "app.css has a light media block");
    for (const token of TOKENS) {
        assert.ok(darkTokens.has(token), `${token} missing in dark :root`);
        assert.ok(lightTokens.has(token), `${token} missing in light block`);
    }
});

test("surfaces carry no hue of their own, so the glass can take on what's beneath it", () => {
    for (const [, value] of css.matchAll(/--item\s*:\s*([^;]+);/g)) {
        assert.ok(!value.includes("#"), `--item has a fixed colour: ${value}`);
    }
    for (const [, value] of css.matchAll(/--(?:glass-fill|surface-menu)\s*:\s*([^;]+);/g)) {
        assert.ok(!/#(070e1a|1c2f50)\b/i.test(value), `fixed blue surface token remains: ${value}`);
    }
});
