import { execFileSync, spawn, spawnSync } from "node:child_process";
import {
    copyFileSync,
    cpSync,
    existsSync,
    mkdirSync,
    readFileSync,
    rmSync,
    statSync,
    watch,
    writeFileSync,
} from "node:fs";
import { dirname, join } from "node:path";

const root = execFileSync("git", ["rev-parse", "--show-toplevel"], { encoding: "utf8" }).trim();
const scripts = join(root, "apps/desktop/scripts");
const mirror = process.env.WISP_WINDOWS_DIR ?? "/mnt/c/dev/Wisp";
const testDir = process.env.WISP_TEST_DIR ?? "/mnt/c/dev/wisp-test";
const targetDir = process.env.WISP_TARGET_DIR ?? "/mnt/c/dev/wisp-target";

const claimFile = join(testDir, "checkout.txt");

const windowsPath = (path) => execFileSync("wslpath", ["-w", path], { encoding: "utf8" }).trim();

const syncAll = () =>
    execFileSync("rsync", ["-rlt", "--delete", "--filter=:- .gitignore", "--exclude=.git", `${root}/`, `${mirror}/`], {
        stdio: "inherit",
    });

function syncFile(file) {
    if (spawnSync("git", ["-C", root, "check-ignore", "-q", file]).status === 0) return;
    const stat = statSync(join(root, file), { throwIfNoEntry: false });
    if (!stat) return rmSync(join(mirror, file), { recursive: true, force: true });
    if (stat.isDirectory()) return syncAll();
    mkdirSync(dirname(join(mirror, file)), { recursive: true });
    copyFileSync(join(root, file), join(mirror, file));
}

function dev() {
    syncAll();
    const files = execFileSync("git", ["-C", root, "ls-files", "-co", "--exclude-standard"], { encoding: "utf8" });
    // shortcut: folders created after start aren't watched, restart dev:windows to pick them up.
    for (const dir of new Set(files.split("\n").filter(Boolean).map(dirname))) {
        watch(join(root, dir), (_, name) => name && syncFile(join(dir, name)));
    }
    spawn("cmd.exe", ["/c", `cd /d ${windowsPath(mirror)} && pnpm install --frozen-lockfile && pnpm dev:desktop`], {
        cwd: "/mnt/c",
        stdio: "inherit",
    }).on("exit", (code) => process.exit(code ?? 0));
}

// The bundle needs these git-ignored drivers, and a new worktree starts without them.
function bringPawnio() {
    const [main] = execFileSync("git", ["worktree", "list", "--porcelain"], { encoding: "utf8" }).split("\n");
    const pawnio = "apps/desktop/src-tauri/resources/pawnio";
    const from = join(main.slice("worktree ".length), pawnio);
    if (!existsSync(join(root, pawnio)) && existsSync(from)) cpSync(from, join(root, pawnio), { recursive: true });
}

// cargo.exe hangs on an open stdin and on a working directory inside WSL.
function cargo(command, ...args) {
    bringPawnio();
    const manifest = windowsPath(join(root, "apps/desktop/src-tauri/Cargo.toml"));
    execFileSync("cargo.exe", [command, "--manifest-path", manifest, ...args], {
        cwd: testDir,
        env: {
            ...process.env,
            CARGO_TARGET_DIR: windowsPath(targetDir),
            TAURI_CONFIG: '{"identifier":"com.wisp.membench"}',
            WSLENV: [process.env.WSLENV, "CARGO_TARGET_DIR", "TAURI_CONFIG"].filter(Boolean).join(":"),
        },
        stdio: ["ignore", "inherit", "inherit"],
    });
}

function build(profile, ...flags) {
    execFileSync("pnpm", ["--filter", "@wisp/desktop", "build:frontend"], {
        cwd: root,
        env: { ...process.env, TAURI_ENV_PLATFORM: "windows" },
        stdio: ["ignore", "ignore", "inherit"],
    });
    cargo("build", "--bin", "wisp", "--features", "tauri/custom-protocol", ...flags);
    return join(targetDir, profile, "wisp.exe");
}

function node(script, ...args) {
    for (const file of ["cdp.mjs", "memory.mjs", "memory.ps1", "windows-app.mjs"])
        copyFileSync(join(scripts, file), join(testDir, file));
    execFileSync("node.exe", [script, ...args], { cwd: testDir, stdio: "inherit" });
}

function checkClaim() {
    const holder = existsSync(claimFile) ? readFileSync(claimFile, "utf8") : root;
    if (holder !== root)
        throw new Error(
            `${holder} is using the Windows test copy. If that work is done, run pnpm stop:windows, then retry.`,
        );
}

function claim() {
    checkClaim();
    writeFileSync(claimFile, root);
}

function close() {
    const ours = `$_.Path -like '${windowsPath(testDir)}\\*'`;
    const command = `Get-Process | Where-Object { ${ours} } | Stop-Process -Force; Start-Sleep 1`;
    execFileSync("powershell.exe", ["-NoProfile", "-Command", command], {
        cwd: testDir,
        stdio: ["ignore", "inherit", "inherit"],
    });
}

function stop() {
    close();
    rmSync(claimFile, { force: true });
}

function start() {
    claim();
    const exe = build("debug");
    close();
    copyFileSync(exe, join(testDir, "wisp.exe"));
    node("windows-app.mjs", "start");
}

function bench(name, ...args) {
    if (!name) throw new Error("Name this build: pnpm bench:windows <name>");
    const exe = join(testDir, `${name}.exe`);
    claim();
    try {
        if (!existsSync(exe)) copyFileSync(build("release", "--release"), exe);
        close();
        node("memory.mjs", windowsPath(exe), ...args);
    } finally {
        rmSync(claimFile, { force: true });
    }
}

function evaluate() {
    checkClaim();
    node("windows-app.mjs", "eval");
}

const commands = { sync: syncAll, dev, cargo, start, eval: evaluate, stop, bench };
const [name = "sync", ...args] = process.argv.slice(2);
if (!Object.hasOwn(commands, name)) throw new Error(`Use one of: ${Object.keys(commands).join(", ")}`);
if (name !== "sync" && name !== "dev") for (const dir of [testDir, targetDir]) mkdirSync(dir, { recursive: true });
try {
    commands[name](...args);
} catch (error) {
    if (!error.status) throw error;
    process.exit(error.status);
}
