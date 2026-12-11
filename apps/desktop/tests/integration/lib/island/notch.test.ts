import { test } from "node:test";
import { readFileSync } from "node:fs";
import assert from "node:assert/strict";
import { OPEN_WIDTH } from "../../../../src/lib/island/notch.ts";

test("the fixed stage and Mica strip match the widest island", () => {
    const read = (path: string) => readFileSync(new URL(`../../../../${path}`, import.meta.url), "utf8");
    const width = Math.max(...Object.values(OPEN_WIDTH));
    assert.match(read("src-tauri/src/island.rs"), new RegExp(`const STAGE_W: f64 = ${width}\\.0;`));
    assert.match(read("src-tauri/src/backdrop.rs"), new RegExp(`const MICA_SRC_W: u32 = ${width};`));
    assert.match(read("src-tauri/src/backdrop.rs"), /const MICA_SRC_H: u32 = 560;/);
    assert.ok(read("src/app.css").includes(`${width}px 560px;`));
});
