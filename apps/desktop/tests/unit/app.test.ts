import { readFileSync } from "node:fs";
import { test } from "node:test";
import assert from "node:assert/strict";

const css = readFileSync(new URL("../../src/app.css", import.meta.url), "utf8");
const lightIdx = css.indexOf("@media (prefers-color-scheme: light)");
const definedIn = (block: string) => new Set([...block.matchAll(/(--[a-z-]+)\s*:/g)].map((m) => m[1]));
const darkTokens = definedIn(css.slice(0, lightIdx));
const lightTokens = definedIn(css.slice(lightIdx));

const curve = (name: string) =>
    css
        .match(new RegExp(`--ease-${name}: linear\\(([^)]*)\\)`))![1]
        .split(",")
        .map(Number);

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
    "--shadow-float",
    "--surface-menu",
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
    "--card",
    "--card-hi",
    "--card-rim",
    "--card-edge",
    "--sys-room",
    "--sys-room-soft",
    "--sys-cool",
    "--sys-mild",
    "--sys-warm",
    "--sys-hot",
];

test("the island springs run from 0 to 1", () => {
    for (const name of ["unfold", "fold"]) {
        const points = curve(name);
        assert.equal(points[0], 0);
        assert.equal(points.at(-1), 1);
    }
});

test("unfolding visibly springs past its size, and folding barely does", () => {
    const unfold = Math.max(...curve("unfold"));
    assert.ok(unfold > 1.015 && unfold < 1.04, "a visible bounce that never turns rubbery");
    assert.ok(Math.max(...curve("fold")) < 1.02);
});

test("every colour token is defined in both dark and light themes", () => {
    assert.ok(lightIdx > 0, "app.css has a light media block");
    for (const token of TOKENS) {
        assert.ok(darkTokens.has(token), `${token} missing in dark :root`);
        assert.ok(lightTokens.has(token), `${token} missing in light block`);
    }
});

test("chrome tokens are neutral: every hex and rgb() has equal channels", () => {
    const neutral =
        /--(ink|ink-soft|ink-muted|glass-fill|glass-live|glass-fallback|glass-edge[a-z-]*|item|row-hover|track|shadow|shadow-float|surface-menu|card[a-z-]*|preview-ground)\s*:\s*([^;]+);/g;
    for (const [, name, value] of css.matchAll(neutral)) {
        for (const [hex] of value.matchAll(/#[0-9a-f]{6}\b/gi)) {
            const [r, g, b] = [1, 3, 5].map((i) => hex.slice(i, i + 2).toLowerCase());
            assert.ok(r === g && g === b, `--${name} has a hued ${hex}`);
        }
        for (const [, a, b, c] of value.matchAll(/rgb\(\s*(\d+)\s+(\d+)\s+(\d+)/g)) {
            assert.ok(a === b && b === c, `--${name} has a hued rgb(${a} ${b} ${c})`);
        }
    }
});

test("the feed keyframes stay twins, so alternating data-tick restarts the same slide", () => {
    const body = (name: string) => css.match(new RegExp(`@keyframes ${name} \\{([\\s\\S]*?)\\n\\}`))![1];
    assert.equal(body("feed-a"), body("feed-b"));
});

test("tauri.conf.json leaves the window to island.rs", () => {
    const conf = JSON.parse(readFileSync(new URL("../../src-tauri/tauri.conf.json", import.meta.url), "utf8"));
    assert.deepEqual(conf.app.windows, []);
});
