import { setInterval } from "node:timers/promises";

export async function page(port) {
    let tries = 0;
    for await (const _ of setInterval(100)) {
        if (++tries > 100) break;
        const targets = await fetch(`http://127.0.0.1:${port}/json`)
            .then((r) => r.json())
            .catch(() => []);
        const found = targets.find((t) => t.type === "page" && t.url.includes("tauri.localhost"));
        if (found) return found.webSocketDebuggerUrl;
    }
    throw new Error("Wisp's page never appeared");
}

export async function evaluate(port, expression) {
    const socket = new WebSocket(await page(port));
    await new Promise((resolve, reject) => {
        socket.onopen = resolve;
        socket.onerror = reject;
    });
    const reply = new Promise((resolve) => (socket.onmessage = (e) => resolve(JSON.parse(e.data))));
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
