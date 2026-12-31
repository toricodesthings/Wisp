import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const read = (app: string, file: string) =>
    readFileSync(new URL(`../../../../${app}/public/${file}`, import.meta.url), "utf8");

function assertShapesNamed(svg: string) {
    assert.doesNotMatch(svg, /<!--(?:(?!-->)[\s\S])*<!--/, "a comment opens inside another");
    const drawn = svg.slice(svg.indexOf("</defs>"));
    const named: boolean[] = [false];
    for (const [, closing, tag, attrs] of drawn.matchAll(/<(\/?)([a-z]+)([^>]*)>/gi)) {
        if (closing) {
            if (tag === "g") named.pop();
            continue;
        }
        const here = named.at(-1) || attrs.includes("data-part=");
        if (tag === "g" && !attrs.endsWith("/")) named.push(here);
        else if (tag !== "svg") assert.ok(here, `unnamed <${tag}${attrs.slice(0, 60)}>`);
    }
}

for (const file of ["wisp-logo.svg", "wisp-logo-light.svg"]) {
    test(`${file} keeps every drawn shape addressable and matches the website copy`, () => {
        const svg = read("desktop", file);
        assert.equal(read("landing", file), svg);
        assertShapesNamed(svg);
    });
}

test("favicon.svg keeps every drawn shape addressable", () => {
    assertShapesNamed(read("landing", "favicon.svg"));
});
