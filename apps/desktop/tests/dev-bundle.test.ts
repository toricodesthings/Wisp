import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdtempSync, readdirSync, readFileSync, rmSync, statSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";

const DESKTOP_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");

function walkFiles(dir: string): string[] {
    const out: string[] = [];
    for (const name of readdirSync(dir)) {
        const full = join(dir, name);
        if (statSync(full).isDirectory()) out.push(...walkFiles(full));
        else if (full.endsWith(".js") || full.endsWith(".css")) out.push(full);
    }
    return out;
}

test("production bundle excludes all dev logging UI, store, and IPC symbols", () => {
    const outDir = mkdtempSync(join(tmpdir(), "wisp-prod-bundle-"));
    try {
        execFileSync("pnpm", ["exec", "vite", "build", "--outDir", outDir], {
            cwd: DESKTOP_ROOT,
            stdio: "pipe",
        });
        const files = walkFiles(outDir);
        assert.ok(files.length > 0, "expected built JS/CSS chunks");
        const forbidden = ["DevTab", "startDevLogging", "logStore", "log_history", "Filter scope, service, error"];
        for (const file of files) {
            const content = readFileSync(file, "utf8");
            for (const token of forbidden) {
                assert.ok(!content.includes(token), `${file} leaked ${token}`);
            }
        }
    } finally {
        rmSync(outDir, { recursive: true, force: true });
    }
});
