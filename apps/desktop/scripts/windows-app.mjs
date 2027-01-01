import { spawn } from "node:child_process";
import { openSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { evaluate, page } from "./cdp.mjs";

const PORT = 9223;

if (process.argv[2] === "start") {
    const log = openSync(join(import.meta.dirname, "wisp.log"), "w");
    spawn(join(import.meta.dirname, "wisp.exe"), [], {
        detached: true,
        env: { ...process.env, WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS: `--remote-debugging-port=${PORT}` },
        stdio: ["ignore", log, log],
    }).unref();
    await page(PORT);
} else {
    const value = await evaluate(PORT, `(async () => { ${readFileSync(0, "utf8")}\n})()`);
    console.log(JSON.stringify(value));
}
