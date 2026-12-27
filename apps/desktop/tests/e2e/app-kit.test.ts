// The wireframe kit (developer-docs/design/wireframes/app-kit) must inherit from the app, never copy it.
import assert from "node:assert/strict";
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";

const desktop = fileURLToPath(new URL("../../", import.meta.url));
const wireframes = join(desktop, "../../developer-docs/design/wireframes");
const kit = join(wireframes, "app-kit");
const skip = !existsSync(kit) && "developer-docs is not in this checkout";
const read = (path: string) => readFileSync(path, "utf8");
const shared = ["Group", "Menu", "OutputPicker", "PrefRow", "Search", "Tabs"];

// legacy/ is the frozen copy-style kit that older wireframes still load.
const sources = () => readdirSync(kit).filter((f) => f !== "legacy");

test("the catalogue renders every primitive, shared component and icon set", { skip }, () => {
    const catalogue = read(join(kit, "Catalogue.svelte"));
    const primitives = readdirSync(join(desktop, "src/lib/ui/primitives"))
        .filter((f) => f.endsWith(".svelte"))
        .map((f) => f.slice(0, -".svelte".length));
    const names = [...primitives, ...shared, "Icon", "WeatherGlyph"];
    assert.deepEqual(
        names.filter((name) => !catalogue.includes(`<${name}`)),
        [],
    );
    for (const set of ["ICONS", "GLYPHS"]) assert.ok(catalogue.includes(`Object.keys(${set})`), set);
});

test("kit.css declares no tokens and the kit draws no icons", { skip }, () => {
    assert.doesNotMatch(read(join(kit, "kit.css")), /(^|[;{\s])--[\w-]+\s*:/);
    for (const file of sources()) assert.ok(!read(join(kit, file)).includes("<path"), file);
});

test("draft option.css holds no shared values", { skip }, () => {
    const drafts = join(wireframes, "drafts");
    const files = existsSync(drafts) ? readdirSync(drafts, { recursive: true, encoding: "utf8" }) : [];
    for (const file of files.filter((f) => f.endsWith("option.css"))) {
        const css = read(join(drafts, file));
        assert.doesNotMatch(css, /border-radius|z-index\s*:\s*-?\d|(transition|animation)[^;]*\b[\d.]+m?s\b/, file);
    }
});
