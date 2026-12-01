import { test } from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const root = new URL("../../../", import.meta.url);
const plugin = fileURLToPath(new URL("tools/oxlint-wisp.mjs", root));
const oxlint = fileURLToPath(new URL("node_modules/.bin/oxlint", root));
const fixture = fileURLToPath(new URL("fixtures/lint-bad.svelte", import.meta.url));

const RULES = [
    "surface-tokens",
    "surface-literals",
    "focus-ring",
    "layers",
    "motion",
    "fonts",
    "no-dom-title",
    "icon-label",
    "primitives",
    "search-field",
    "keycap",
    "switcher",
    "no-banner",
    "no-arbitrary",
    "no-loading-copy",
];

function lint(): string[] {
    const config = join(mkdtempSync(join(tmpdir(), "wisp-lint-")), ".oxlintrc.json");
    const rules = Object.fromEntries(RULES.map((r) => [`wisp/${r}`, "error"]));
    writeFileSync(config, JSON.stringify({ jsPlugins: [plugin], categories: { correctness: "off" }, rules }));
    let out: string;
    try {
        out = execFileSync(oxlint, ["-c", config, "-f", "json", fixture], { encoding: "utf8" });
    } catch (e) {
        out = (e as { stdout: string }).stdout;
    }
    return (JSON.parse(out) as { diagnostics: { code: string; message: string }[] }).diagnostics.map(
        (d) => `${d.code} ${d.message}`,
    );
}

test("every Wisp UI rule catches its violation in markup, style and script", () => {
    const found = lint();
    for (const rule of RULES)
        assert.ok(
            found.some((d) => d.startsWith(`wisp(${rule})`)),
            `wisp/${rule} missed:\n${found.join("\n")}`,
        );
    for (const message of ["never all", "ease-in", "var(--ease-fold)", "prefers-reduced-motion", "data-calm"])
        assert.ok(
            found.some((d) => d.includes(message)),
            `motion missed "${message}"`,
        );
});
