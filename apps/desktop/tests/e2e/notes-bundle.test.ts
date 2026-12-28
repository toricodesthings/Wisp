import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdtempSync, readdirSync, readFileSync, rmSync, statSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import process from "node:process";
import test from "node:test";
import { fileURLToPath } from "node:url";

const DESKTOP_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "../..");

function walkJs(dir: string): string[] {
    const out: string[] = [];
    for (const name of readdirSync(dir)) {
        const full = join(dir, name);
        if (statSync(full).isDirectory()) out.push(...walkJs(full));
        else if (full.endsWith(".js")) out.push(full);
    }
    return out;
}

test("TipTap and ProseMirror stay out of the entry chunk and load only with Notes", () => {
    const outDir = mkdtempSync(join(tmpdir(), "wisp-notes-bundle-"));
    try {
        execFileSync("pnpm", ["exec", "vite", "build", "--bypass-lock", "--outDir", outDir], {
            cwd: DESKTOP_ROOT,
            env: { ...process.env, TAURI_ENV_PLATFORM: "windows" },
            stdio: "pipe",
        });
        const files = walkJs(outDir);
        const entry = files.find((f) => /assets\/index-[^/]*\.js$/.test(f));
        assert.ok(entry, "expected an entry chunk");
        const entryText = readFileSync(entry, "utf8").toLowerCase();
        assert.ok(!entryText.includes("prosemirror"), "entry chunk leaked prosemirror");

        const lazyWithEditor = files.filter(
            (f) => f !== entry && readFileSync(f, "utf8").toLowerCase().includes("prosemirror"),
        );
        assert.ok(lazyWithEditor.length > 0, "expected prosemirror in a lazy Notes chunk");
    } finally {
        rmSync(outDir, { recursive: true, force: true });
    }
});
