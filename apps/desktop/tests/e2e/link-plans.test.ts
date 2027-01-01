import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import {
    existsSync,
    lstatSync,
    mkdirSync,
    mkdtempSync,
    readFileSync,
    realpathSync,
    renameSync,
    rmSync,
    writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import process from "node:process";
import { test, type TestContext } from "node:test";
import { fileURLToPath } from "node:url";

const script = fileURLToPath(new URL("../../../../tools/link-plans.mjs", import.meta.url));
const skip = process.platform === "win32" && "Windows needs a privilege to create links";

/** A repo with one ignored plan, and a worktree of it that has been linked once. */
function checkouts(t: TestContext) {
    const dir = realpathSync(mkdtempSync(join(tmpdir(), "link plans-")));
    t.after(() => rmSync(dir, { recursive: true, force: true }));
    const [main, worktree] = [join(dir, "main"), join(dir, "worktree")];
    const plan = (checkout: string, name: string) => join(checkout, "developer-docs/updates", name);
    const git = (cwd: string, ...args: string[]) =>
        execFileSync("git", ["-c", "user.name=t", "-c", "user.email=t@t", ...args], { cwd, encoding: "utf8" });
    const link = (cwd = worktree) => spawnSync(process.execPath, [script], { cwd, encoding: "utf8" });
    mkdirSync(join(main, "developer-docs/updates"), { recursive: true });
    writeFileSync(join(main, ".gitignore"), "/developer-docs/updates/*\n!/developer-docs/updates/AGENTS.md\n");
    writeFileSync(plan(main, "AGENTS.md"), "rules");
    git(main, "init", "-q");
    git(main, "add", "-A");
    git(main, "commit", "-qm", "start");
    writeFileSync(plan(main, "1.0.0.md"), "planned");
    git(main, "worktree", "add", "-q", worktree);
    assert.equal(link().status, 0);
    return { main, worktree, plan, git, link };
}

test("a worktree's plans are links that git ignores and edits reach", { skip }, (t) => {
    const { main, worktree, plan, git, link } = checkouts(t);
    assert.ok(!lstatSync(plan(worktree, "AGENTS.md")).isSymbolicLink());
    assert.equal(git(worktree, "status", "--porcelain"), "");
    writeFileSync(plan(worktree, "1.0.0.md"), "in progress");
    assert.equal(link().status, 0);
    assert.equal(link(main).status, 0);
    assert.ok(!lstatSync(plan(main, "1.0.0.md")).isSymbolicLink());
    git(main, "worktree", "remove", "--force", worktree);
    assert.equal(readFileSync(plan(main, "1.0.0.md"), "utf8"), "in progress");
});

test("a plan written in a worktree moves to the main checkout, and a shipped one leaves no link", { skip }, (t) => {
    const { main, worktree, plan, link } = checkouts(t);
    writeFileSync(plan(worktree, "2.0.0.md"), "new plan");
    rmSync(plan(main, "1.0.0.md"));
    assert.equal(link().status, 0);
    assert.equal(readFileSync(plan(main, "2.0.0.md"), "utf8"), "new plan");
    assert.ok(lstatSync(plan(worktree, "2.0.0.md")).isSymbolicLink());
    assert.ok(!lstatSync(plan(worktree, "1.0.0.md"), { throwIfNoEntry: false }));
});

test("a link that an edit replaced is reported and neither version is overwritten", { skip }, (t) => {
    const { main, worktree, plan, link } = checkouts(t);
    writeFileSync(join(worktree, "edit"), "edited copy");
    renameSync(join(worktree, "edit"), plan(worktree, "1.0.0.md"));
    const { status, stderr } = link();
    assert.equal(status, 1);
    assert.match(stderr, /updates\/1\.0\.0\.md/);
    assert.equal(readFileSync(plan(main, "1.0.0.md"), "utf8"), "planned");
    assert.equal(readFileSync(plan(worktree, "1.0.0.md"), "utf8"), "edited copy");
    assert.ok(existsSync(plan(worktree, "AGENTS.md")));
});
