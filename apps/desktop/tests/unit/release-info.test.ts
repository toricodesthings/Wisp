import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { test } from "node:test";
import assert from "node:assert/strict";
import { checkChangelog, readReleaseInfo, versionLabel } from "../../release-info.ts";

test("0.x versions read as Beta", () => {
    assert.equal(versionLabel("0.2.0"), "v0.2.0 Beta");
    assert.equal(versionLabel("1.0.0"), "v1.0.0");
});

test("the changelog must carry the current release and short bullets", () => {
    assert.doesNotThrow(() => checkChangelog("## [0.2.0] - 2026-11-27\n- Short.", "0.2.0"));
    assert.throws(() => checkChangelog("## [Unreleased]\n- Short.", "0.2.0"), /no "## \[0\.2\.0\]"/);
    assert.throws(() => checkChangelog(`## [0.2.0]\n- ${"x".repeat(121)}`, "0.2.0"), /120 characters/);
});

test("readReleaseInfo validates package.json version against CHANGELOG.md", () => {
    const dir = mkdtempSync(join(tmpdir(), "wisp-release-"));
    const rootUrl = pathToFileURL(`${dir}/`);
    try {
        writeFileSync(join(dir, "package.json"), JSON.stringify({ version: "1.4.0" }));
        writeFileSync(join(dir, "CHANGELOG.md"), "## [1.4.0] - 2026-12-01\n- Added tests.\n");
        assert.deepEqual(readReleaseInfo(rootUrl), { version: "v1.4.0", semver: "1.4.0" });

        writeFileSync(join(dir, "package.json"), JSON.stringify({}));
        assert.throws(() => readReleaseInfo(rootUrl), /missing "version"/);
    } finally {
        rmSync(dir, { recursive: true, force: true });
    }
});
