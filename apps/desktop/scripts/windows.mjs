import { execFileSync, spawn, spawnSync } from "node:child_process";
import { copyFileSync, mkdirSync, rmSync, statSync, watch } from "node:fs";
import { dirname, join } from "node:path";

const root = execFileSync("git", ["rev-parse", "--show-toplevel"], { encoding: "utf8" }).trim();
const mirror = process.env.WISP_WINDOWS_DIR ?? "/mnt/c/dev/Wisp";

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

syncAll();

if (process.argv[2] === "dev") {
    const files = execFileSync("git", ["-C", root, "ls-files", "-co", "--exclude-standard"], { encoding: "utf8" });
    // shortcut: folders created after start aren't watched, restart dev:windows to pick them up.
    for (const dir of new Set(files.split("\n").filter(Boolean).map(dirname))) {
        watch(join(root, dir), (_, name) => name && syncFile(join(dir, name)));
    }
    const win = execFileSync("wslpath", ["-w", mirror], { encoding: "utf8" }).trim();
    spawn("cmd.exe", ["/c", `cd /d ${win} && pnpm install --frozen-lockfile && pnpm dev:desktop`], {
        cwd: "/mnt/c",
        stdio: "inherit",
    }).on("exit", (code) => process.exit(code ?? 0));
}
