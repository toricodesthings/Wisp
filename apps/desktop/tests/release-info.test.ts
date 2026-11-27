import { test } from "node:test";
import assert from "node:assert/strict";
import { checkChangelog, readReleaseInfo, versionLabel } from "../release-info.ts";

test("0.x versions read as Beta", () => {
    assert.equal(versionLabel("0.2.0"), "v0.2.0 Beta");
    assert.equal(versionLabel("1.0.0"), "v1.0.0");
});

test("the changelog must carry the current release and short bullets", () => {
    assert.doesNotThrow(() => checkChangelog("## [0.2.0] - 2026-11-27\n- Short.", "0.2.0"));
    assert.throws(() => checkChangelog("## [Unreleased]\n- Short.", "0.2.0"), /no "## \[0\.2\.0\]"/);
    assert.throws(() => checkChangelog(`## [0.2.0]\n- ${"x".repeat(121)}`, "0.2.0"), /120 characters/);
});

test("the repo's own package.json and CHANGELOG agree", () => {
    assert.match(readReleaseInfo(new URL("../../../", import.meta.url)).version, /^v\d+\.\d+\.\d+/);
});
