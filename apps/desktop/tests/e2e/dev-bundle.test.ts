import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdtempSync, readdirSync, readFileSync, rmSync, statSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import test from "node:test";
import process from "node:process";
import { fileURLToPath } from "node:url";

const DESKTOP_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "../..");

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
        execFileSync("pnpm", ["exec", "vite", "build", "--bypass-lock", "--outDir", outDir], {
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

test("a Tauri build splits the shelf pages, loads the editor only with Notes, and carries no preview fixtures", () => {
    const outDir = mkdtempSync(join(tmpdir(), "wisp-tauri-bundle-"));
    try {
        const output = execFileSync("pnpm", ["exec", "vite", "build", "--bypass-lock", "--outDir", outDir], {
            cwd: DESKTOP_ROOT,
            env: { ...process.env, TAURI_ENV_PLATFORM: "windows" },
            encoding: "utf8",
            stdio: "pipe",
        });
        assert.ok(!output.includes("500 kB"), "a chunk passed Vite's size warning");
        const files = walkFiles(outDir);
        const entry = files.find((f) => /assets\/index-[^/]*\.js$/.test(f));
        assert.ok(entry, "expected an entry chunk");
        assert.ok(statSync(entry).size < 200_000, `entry chunk is ${statSync(entry).size} bytes`);
        for (const page of ["Finance", "Music", "Clock", "System", "Settings"])
            assert.ok(
                files.some((f) => new RegExp(`/${page}-[^/]*\\.js$`).test(f)),
                `missing ${page} chunk`,
            );
        const withEditor = files.filter((f) => readFileSync(f, "utf8").toLowerCase().includes("prosemirror"));
        assert.ok(!withEditor.includes(entry), "entry chunk leaked prosemirror");
        assert.ok(
            withEditor.some((f) => f.endsWith(".js")),
            "expected prosemirror in a lazy Notes chunk",
        );
        const fixtureOnly = ["RTX 4070 SUPER", "Lantern Home", "Treasury yields ease", "Spot Bitcoin inflows"];
        for (const file of files) {
            const content = readFileSync(file, "utf8");
            for (const token of fixtureOnly) assert.ok(!content.includes(token), `${file} leaked ${token}`);
        }
    } finally {
        rmSync(outDir, { recursive: true, force: true });
    }
});
