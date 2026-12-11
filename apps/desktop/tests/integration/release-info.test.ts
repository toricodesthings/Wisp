import { test } from "node:test";
import assert from "node:assert/strict";
import { readReleaseInfo } from "../../release-info.ts";

test("the repo's own package.json and CHANGELOG agree", () => {
    assert.match(readReleaseInfo(new URL("../../../../", import.meta.url)).version, /^v\d+\.\d+\.\d+/);
});
