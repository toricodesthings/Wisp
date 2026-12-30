import { test } from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const root = new URL("../../../../", import.meta.url);
const plugin = fileURLToPath(new URL("tools/oxlint-wisp.mjs", root));
const oxlint = fileURLToPath(new URL("node_modules/.bin/oxlint", root));
const fixture = fileURLToPath(new URL("../fixtures/lint-bad.svelte", import.meta.url));

const RULES = [
    "surface-tokens",
    "surface-literals",
    "focus-ring",
    "layers",
    "motion",
    "fonts",
    "radius",
    "no-dom-title",
    "icon-label",
    "primitives",
    "raw-controls",
    "search-field",
    "keycap",
    "switcher",
    "no-banner",
    "no-arbitrary",
    "no-loading-copy",
];

function runLint(rules: Record<string, string>, target: string): string[] {
    const config = join(mkdtempSync(join(tmpdir(), "wisp-lint-")), ".oxlintrc.json");
    writeFileSync(config, JSON.stringify({ jsPlugins: [plugin], categories: { correctness: "off" }, rules }));
    let out: string;
    try {
        out = execFileSync(oxlint, ["-c", config, "-f", "json", target], { encoding: "utf8" });
    } catch (e) {
        out = (e as { stdout: string }).stdout;
    }
    return (JSON.parse(out) as { diagnostics: { code: string; message: string }[] }).diagnostics.map(
        (d) => `${d.code} ${d.message}`,
    );
}

test("every Wisp UI rule catches its violation in markup, style and script", () => {
    const found = runLint(Object.fromEntries(RULES.map((r) => [`wisp/${r}`, "error"])), fixture);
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

test("wisp/tests-dir catches a test file placed inside src/", () => {
    const dir = mkdtempSync(join(tmpdir(), "wisp-tests-dir-"));
    mkdirSync(join(dir, "src"), { recursive: true });
    const bad = join(dir, "src", "foo.test.ts");
    writeFileSync(bad, "export const x = 1;\n");
    const found = runLint({ "wisp/tests-dir": "error" }, bad);
    assert.ok(
        found.some((d) => d.startsWith("wisp(tests-dir)")),
        `wisp/tests-dir missed:\n${found.join("\n")}`,
    );
});
