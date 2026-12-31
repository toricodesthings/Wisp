import { test } from "node:test";
import { readFileSync } from "node:fs";
import assert from "node:assert/strict";
import { OPEN_WIDTH } from "../../../../src/lib/island/notch.ts";

const read = (path: string) => readFileSync(new URL(`../../../../${path}`, import.meta.url), "utf8");
const numbers = (list: string) => list.split(",").flatMap((n) => (n.trim() ? [Number(n)] : []));

test("the fixed stage and Mica strip match the widest island", () => {
    const width = Math.max(...Object.values(OPEN_WIDTH));
    assert.match(read("src-tauri/src/island.rs"), new RegExp(`const STAGE_W: f64 = ${width}\\.0;`));
    assert.match(read("src-tauri/src/backdrop.rs"), new RegExp(`const MICA_SRC_W: u32 = ${width};`));
    assert.match(read("src-tauri/src/backdrop.rs"), /const MICA_SRC_H: u32 = 560;/);
    assert.ok(read("src/app.css").includes(`${width}px 560px;`));
});

test("the horizon Home stage fills the island inside its 16px padding", () => {
    assert.ok(read("src/lib/pages/Home.svelte").includes(`width: ${OPEN_WIDTH.horizon - 2 * 16}px;`));
});

test("the native backdrop moves on the same springs as the glass", () => {
    for (const name of ["unfold", "fold"]) {
        const css = read("src/app.css").match(new RegExp(`--ease-${name}: linear\\(([^)]*)\\)`))![1];
        const rust = read("src-tauri/src/backdrop.rs").match(
            new RegExp(`const ${name.toUpperCase()}_CURVE: [^=]*= \\[([^\\]]*)\\]`),
        )![1];
        assert.deepEqual(numbers(rust), numbers(css), name);
    }
});
