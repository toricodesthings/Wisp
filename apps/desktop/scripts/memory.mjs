// Measures a Windows release build's whole process tree. Usage and the build command: src-tauri/AGENTS.md.
import { spawn } from "node:child_process";
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { createInterface } from "node:readline";
import { setInterval, setTimeout as sleep } from "node:timers/promises";
import { fileURLToPath } from "node:url";
import { parseArgs } from "node:util";

const { values, positionals } = parseArgs({
    allowPositionals: true,
    options: {
        out: { type: "string" },
        flags: { type: "string", default: "" },
        cooldown: { type: "string", default: "16" },
        cycles: { type: "string", default: "10" },
        port: { type: "string", default: "9333" },
    },
});
const [exe] = positionals;
if (!exe || process.platform !== "win32") throw new Error("Run on Windows: node memory.mjs <bench build of wisp.exe>");

// Wisp turns on start-with-Windows on a profile's first run; the marker keeps a bench from touching that.
const profile = join(process.env.APPDATA, "com.wisp.membench");
mkdirSync(profile, { recursive: true });
writeFileSync(join(profile, "first-run"), "");

const helper = spawn(
    "powershell.exe",
    ["-NoProfile", "-ExecutionPolicy", "Bypass", "-File", join(dirname(fileURLToPath(import.meta.url)), "memory.ps1")],
    { stdio: ["pipe", "pipe", "inherit"] },
);
const answers = createInterface({ input: helper.stdout })[Symbol.asyncIterator]();
async function ask(line) {
    helper.stdin.write(`${line}\n`);
    const { value, done } = await answers.next();
    if (done) throw new Error("memory.ps1 stopped");
    return JSON.parse(value);
}

const app = spawn(exe, [], {
    env: {
        ...process.env,
        WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS: `--remote-debugging-port=${values.port} ${values.flags}`,
    },
    stdio: "ignore",
});

async function page() {
    let tries = 0;
    for await (const _ of setInterval(100)) {
        if (++tries > 100) break;
        const targets = await fetch(`http://127.0.0.1:${values.port}/json`)
            .then((r) => r.json())
            .catch(() => []);
        const found = targets.find((t) => t.type === "page" && t.url.includes("tauri.localhost"));
        if (found) return found.webSocketDebuggerUrl;
    }
    throw new Error("Wisp's page never appeared");
}

// Connects only for the length of one call, so an attached debugger never counts towards a sample.
async function run(fn, ...args) {
    const socket = new WebSocket(await page());
    await new Promise((resolve, reject) => {
        socket.onopen = resolve;
        socket.onerror = reject;
    });
    const reply = new Promise((resolve) => (socket.onmessage = (e) => resolve(JSON.parse(e.data))));
    const expression = `(${fn})(...${JSON.stringify(args)})`;
    socket.send(
        JSON.stringify({
            id: 1,
            method: "Runtime.evaluate",
            params: { expression, awaitPromise: true, returnByValue: true },
        }),
    );
    const { result } = await reply;
    socket.close();
    if (result.exceptionDetails) throw new Error(JSON.stringify(result.exceptionDetails));
    return result.result.value;
}

const sample = () => ask(`sample ${app.pid}`);
const report = {};
const mb = (n) => (n / 1048576).toFixed(1).padStart(7);
async function measure(state) {
    const runs = [];
    const from = performance.now();
    for await (const _ of setInterval(1000)) {
        if (runs.push(await sample()) === 3) break;
    }
    const seconds = (performance.now() - from) / 1000;
    const sum = (r, k) => r.reduce((n, p) => n + p[k], 0);
    const cpu = (sum(runs[2], "cpu") - sum(runs[0], "cpu")) / seconds;
    const middle = runs.sort((a, b) => sum(a, "pws") - sum(b, "pws"))[1];
    report[state] = { cpu, processes: middle };
    console.log(`\n${state.padEnd(44)}private WS   commit   shared`);
    for (const p of middle) console.log(`  ${p.kind.padEnd(42)}${mb(p.pws)}  ${mb(p.commit)}  ${mb(p.shared)}`);
    const total = ["pws", "commit", "shared"].map((k) => mb(sum(middle, k))).join("  ");
    console.log(`  ${"total".padEnd(42)}${total}   cpu ${cpu.toFixed(0)} ms/s`);
}

// Runs in the page: resolves with the milliseconds from the input to the first frame that shows `selector`.
const timeTo = (selector, type) =>
    new Promise((resolve) => {
        const island = document.querySelector(".island");
        const from = performance.now();
        const look = () =>
            document.querySelector(selector)
                ? requestAnimationFrame(() => resolve(performance.now() - from))
                : performance.now() - from > 5000
                  ? resolve(null)
                  : requestAnimationFrame(look);
        island.dispatchEvent(new PointerEvent(type, { bubbles: type === "pointerdown", button: 0 }));
        dispatchEvent(new PointerEvent("pointerup"));
        look();
    });
const key = (k) => dispatchEvent(new KeyboardEvent("keydown", { key: k }));
const leave = () => document.querySelector(".island").dispatchEvent(new PointerEvent("pointerleave"));
const orbit = () => {
    let t = 0;
    clearInterval(window.benchOrbit);
    window.benchOrbit = setInterval(() => {
        t += 0.12;
        dispatchEvent(
            new PointerEvent("pointermove", { clientX: 440 + 500 * Math.cos(t), clientY: 300 + 300 * Math.sin(t) }),
        );
    }, 33);
};
const SETTINGS = { weather: "on", place: { name: "London", lat: 51.5, lon: -0.12 }, lyrics: "off", expressions: true };
// Reloads in the same task, before the running page can write its own settings back.
const seed = (settings) => {
    const raw = JSON.stringify({ ...JSON.parse(localStorage.getItem("wisp.settings") ?? "{}"), ...settings });
    localStorage.setItem("wisp.settings", raw);
    location.reload();
};

const latency = { peek: [], open: [], wake: [] };
async function openClose(pages, dwell) {
    latency.peek.push(await run(timeTo, ".peek", "pointerenter"));
    await run(leave);
    await sleep(300);
    latency.open.push(await run(timeTo, ".open-shell > *", "pointerdown"));
    for await (const k of pages) {
        await sleep(dwell);
        await run(key, k);
    }
}

try {
    await page();
    await sleep(1500);
    await run(seed, SETTINGS);
    await sleep(1500);
    const { outdated } = await run(() => window.__TAURI_INTERNALS__.invoke("sensors_status"));
    // System would offer to update the sensor service, which raises a Windows prompt.
    const pages = outdated ? "2347" : "234567";
    await run(orbit);
    // Wisp trims itself a few seconds after settling; a sample waits until the moving eyes have paged back in.
    await sleep(values.cooldown * 1000);
    await measure("1 cold rest");

    await openClose([...pages, "1", "7"], 1200);
    await sleep(1500);
    await measure("2 open peak");
    await run(key, "Escape");
    await sleep(values.cooldown * 1000);
    await measure("3 rest after open");

    const soak = [];
    for await (const i of Array(Number(values.cycles)).keys()) {
        await openClose([pages[i % pages.length]], 400);
        await sleep(400);
        await run(key, "Escape");
        await sleep(500);
        const all = await sample();
        soak.push(all.reduce((sum, p) => sum + p.commit, 0));
    }
    await sleep(values.cooldown * 1000);
    await measure("3b rest after soak");

    await ask(`display ${app.pid} 0`);
    await sleep(10_000);
    await measure("4 deep idle");
    const from = performance.now();
    await ask(`display ${app.pid} 1`);
    await run(() => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))));
    latency.wake.push(performance.now() - from);
    latency.open.push(await run(timeTo, ".open-shell > *", "pointerdown"));

    const browser = await ask(`args ${app.pid}`);
    const result = { exe, flags: values.flags, outdated, browser, report, soak, latency };
    if (values.out) writeFileSync(values.out, JSON.stringify(result, null, 2));
    console.log("\nsoak commit", soak.map(mb).join(""));
    console.log(
        "latency ms",
        JSON.stringify(latency, (_, v) => (typeof v === "number" ? Math.round(v) : v)),
    );
} finally {
    app.kill();
    helper.stdin.end();
}
