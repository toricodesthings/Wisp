import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, writeFileSync } from "node:fs";
import { EMOTIONS, render } from "../../src/lib/mascot/rig.ts";

const poses = [
    ["happy", 0.35],
    ["neutral", 0.4],
] as const;

for (const [pose, gazeY] of poses) {
    test(`Spotify callback page's ${pose} eyes are the rig's render`, () => {
        const svg = render({ ...EMOTIONS[pose].params, gazeY }, { mode: "dark", id: `cb-${pose}`, ambient: "none" });
        const file = new URL(`../../src-tauri/assets/eyes-${pose}.svg`, import.meta.url);
        if (process.env.UPDATE_EYES) writeFileSync(file, svg);
        assert.equal(readFileSync(file, "utf8"), svg, "rig changed: rerun with UPDATE_EYES=1");
    });
}
