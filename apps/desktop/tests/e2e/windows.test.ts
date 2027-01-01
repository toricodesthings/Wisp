import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { chmodSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { delimiter, join } from "node:path";
import process from "node:process";
import { test, type TestContext } from "node:test";
import { fileURLToPath } from "node:url";

const script = fileURLToPath(new URL("../../scripts/windows.mjs", import.meta.url));
const skip = process.platform === "win32" && "windows.mjs runs in WSL";

interface Call {
    name: string;
    args: string[];
    cwd: string;
    env: Record<string, string | undefined>;
}

/** Runs windows.mjs with stand-ins for the Windows programs that record how each was called. */
function windows(t: TestContext, ...args: string[]) {
    const dir = mkdtempSync(join(tmpdir(), "wisp-windows-"));
    t.after(() => rmSync(dir, { recursive: true, force: true }));
    const [bin, testDir, target, log] = ["bin", "test", "target", "log"].map((name) => join(dir, name));
    mkdirSync(bin);
    for (const profile of ["debug", "release"]) {
        mkdirSync(join(target, profile), { recursive: true });
        writeFileSync(join(target, profile, "wisp.exe"), profile);
    }
    const record = `#!${process.execPath}
const { CARGO_TARGET_DIR, TAURI_CONFIG, TAURI_ENV_PLATFORM, WSLENV } = process.env;
const [name, args] = [require("node:path").basename(process.argv[1]), process.argv.slice(2)];
if (name === "wslpath") console.log("W:" + args[1]);
else require("node:fs").appendFileSync(${JSON.stringify(log)}, JSON.stringify({
    name, args, cwd: process.cwd(), env: { CARGO_TARGET_DIR, TAURI_CONFIG, TAURI_ENV_PLATFORM, WSLENV },
}) + "\\n");
`;
    for (const name of ["wslpath", "pnpm", "cargo.exe", "node.exe", "powershell.exe"]) {
        writeFileSync(join(bin, name), record);
        chmodSync(join(bin, name), 0o755);
    }
    const env = {
        ...process.env,
        PATH: bin + delimiter + process.env.PATH,
        WISP_TEST_DIR: testDir,
        WISP_TARGET_DIR: target,
        WSLENV: "KEEP",
    };
    const run = (...command: string[]) => {
        rmSync(log, { force: true });
        const { status, stderr } = spawnSync(process.execPath, [script, ...command], { env, encoding: "utf8" });
        assert.equal(status, 0, stderr);
        const calls = readFileSync(log, "utf8").trim().split("\n");
        return calls.map((line) => JSON.parse(line) as Call);
    };
    return { calls: run(...args), run, testDir, target };
}

test("cargo:windows keeps the Windows target folder and test identity inside its own process", { skip }, (t) => {
    const { calls, testDir, target } = windows(t, "cargo", "clippy", "--all-targets", "--", "-D", "warnings");
    assert.equal(calls.length, 1);
    const [{ name, args, cwd, env }] = calls;
    assert.equal(name, "cargo.exe");
    assert.deepEqual(args.slice(0, 2), ["clippy", "--manifest-path"]);
    assert.match(args[2], /^W:.*src-tauri\/Cargo\.toml$/);
    assert.deepEqual(args.slice(3), ["--all-targets", "--", "-D", "warnings"]);
    assert.equal(cwd, testDir);
    assert.equal(env.CARGO_TARGET_DIR, `W:${target}`);
    assert.deepEqual(JSON.parse(env.TAURI_CONFIG ?? ""), { identifier: "com.wisp.membench" });
    assert.equal(env.WSLENV, "KEEP:CARGO_TARGET_DIR:TAURI_CONFIG");
});

test("start:windows builds without the release profile, then swaps the running copy", { skip }, (t) => {
    const { calls, testDir } = windows(t, "start");
    assert.deepEqual(
        calls.map((call) => call.name),
        ["pnpm", "cargo.exe", "powershell.exe", "node.exe"],
    );
    const [frontend, cargo, stop, start] = calls;
    assert.deepEqual(frontend.args, ["--filter", "@wisp/desktop", "build:frontend"]);
    assert.equal(frontend.env.TAURI_ENV_PLATFORM, "windows");
    assert.ok(cargo.args.includes("tauri/custom-protocol"));
    assert.ok(!cargo.args.includes("--release"));
    assert.ok(stop.args.at(-1)?.includes(`W:${testDir}\\*`));
    assert.deepEqual(start.args, ["windows-app.mjs", "start"]);
    assert.equal(readFileSync(join(testDir, "wisp.exe"), "utf8"), "debug");
    assert.ok(existsSync(join(testDir, "cdp.mjs")));
});

test("bench:windows builds a name once, so two builds can alternate", { skip }, (t) => {
    const { calls, run, testDir } = windows(t, "bench", "before", "--cycles", "2");
    assert.ok(calls.some((call) => call.name === "cargo.exe" && call.args.includes("--release")));
    assert.equal(readFileSync(join(testDir, "before.exe"), "utf8"), "release");
    assert.deepEqual(calls.at(-1)?.args, ["memory.mjs", `W:${testDir}/before.exe`, "--cycles", "2"]);
    assert.deepEqual(
        run("bench", "before").map((call) => call.name),
        ["powershell.exe", "node.exe"],
    );
});

test("only one checkout drives the Windows test copy at a time", { skip }, (t) => {
    const { calls, run, testDir } = windows(t, "start");
    const claim = join(testDir, "checkout.txt");
    assert.equal(calls.length, 4);
    writeFileSync(claim, "/another/checkout");
    for (const command of ["start", "eval", "bench"])
        assert.throws(() => run(command, "x"), /\/another\/checkout is using/);
    run("stop");
    assert.ok(!existsSync(claim));
});
