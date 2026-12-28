import { Channel, invoke, isTauri } from "@tauri-apps/api/core";
import { listen } from "@tauri-apps/api/event";
import { createLogger } from "../log.ts";

const log = createLogger("platform:window");

let lastFitW = -1;
let lastFitH = -1;

export function fitSize(width: number, height: number) {
    if (!isTauri()) return;
    const w = Math.round(width);
    const h = Math.round(height);
    if (w <= 0 || h <= 0 || (w === lastFitW && h === lastFitH)) return;
    lastFitW = w;
    lastFitH = h;
    void invoke("fit", { width: w, height: h }).catch((err) =>
        log.error("IPC fit failed", err, { kind: "ipc", cmd: "fit" }),
    );
}

export function fitWindow(el: HTMLElement) {
    if (!isTauri()) return;
    // A hidden webview may never deliver ResizeObserver callbacks, and the window only shows after the first fit.
    fitSize(el.offsetWidth, el.offsetHeight);
    const observer = new ResizeObserver(([entry]) => {
        const [box] = entry.borderBoxSize;
        fitSize(box.inlineSize, box.blockSize);
    });
    observer.observe(el);
    return () => observer.disconnect();
}

export function holdFocus(on: boolean) {
    if (!isTauri()) return;
    void invoke("focus", { on }).catch((err) => log.error("IPC focus failed", err, { kind: "ipc", cmd: "focus" }));
}

export function onToggle(handler: (keyboard: boolean) => void) {
    if (!isTauri()) return;
    const off = listen<{ keyboard?: boolean } | null>("toggle", (event) => {
        handler(Boolean(event.payload?.keyboard));
    });
    return () => void off.then((unlisten) => unlisten());
}

export function watchOutside(on: boolean) {
    if (!isTauri()) return;
    void invoke("watch_outside", { on }).catch((err) =>
        log.error("IPC watch_outside failed", err, { kind: "ipc", cmd: "watch_outside" }),
    );
}

export function onOutside(handler: () => void) {
    if (!isTauri()) return;
    const off = listen("outside", handler);
    return () => void off.then((unlisten) => unlisten());
}

export function watchTyping(on: boolean) {
    if (!isTauri()) return;
    void invoke("watch_typing", { on }).catch((err) =>
        log.error("IPC watch_typing failed", err, { kind: "ipc", cmd: "watch_typing" }),
    );
}

export function onDesktopTyping(handler: () => void) {
    if (!isTauri()) return;
    const off = listen("desktop-typing", handler);
    return () => void off.then((unlisten) => unlisten());
}

export function followCursor(on: boolean) {
    if (!isTauri()) return;
    void invoke("follow_cursor", { on }).catch((err) =>
        log.error("IPC follow_cursor failed", err, { kind: "ipc", cmd: "follow_cursor" }),
    );
}

export function onCursor(handler: (x: number, y: number) => void) {
    if (!isTauri()) return;
    const channel = new Channel<[number, number]>(([x, y]) => handler(x, y));
    void invoke("subscribe_cursor", { channel }).catch((err) =>
        log.error("IPC subscribe_cursor failed", err, { kind: "ipc", cmd: "subscribe_cursor" }),
    );
    return () => {
        channel.onmessage = () => {};
    };
}

export function onDisplayPower(handler: (on: boolean) => void) {
    if (!isTauri()) return;
    const off = listen<boolean>("display-power", (event) => handler(Boolean(event.payload)));
    return () => void off.then((unlisten) => unlisten());
}

/** Tells the shell when it may trim or suspend the page: never while the island is in use or a countdown runs in it. */
export function reportUse(inUse: boolean, counting: boolean) {
    if (!isTauri()) return;
    void invoke("report_use", { inUse, counting }).catch((err) =>
        log.error("IPC report_use failed", err, { kind: "ipc", cmd: "report_use" }),
    );
}

export function setHideFullscreen(on: boolean) {
    if (!isTauri()) return;
    void invoke("set_hide_fullscreen", { on }).catch((err) =>
        log.error("IPC set_hide_fullscreen failed", err, { kind: "ipc", cmd: "set_hide_fullscreen" }),
    );
}

export function onFullscreen(handler: (hidden: boolean) => void) {
    if (!isTauri()) return;
    const off = listen<boolean>("fullscreen", (event) => handler(Boolean(event.payload)));
    return () => void off.then((unlisten) => unlisten());
}

export async function idleSeconds(): Promise<number> {
    if (!isTauri()) return 0;
    try {
        return await invoke<number>("idle_seconds");
    } catch (err) {
        log.warn("IPC idle_seconds failed", { kind: "ipc", cmd: "idle_seconds" }, err);
        return 0;
    }
}

export async function autostart(enabled?: boolean): Promise<boolean> {
    if (!isTauri()) return false;
    try {
        return await invoke<boolean>("autostart", { enabled: enabled ?? null });
    } catch (err) {
        log.warn("IPC autostart failed", { kind: "ipc", cmd: "autostart" }, err);
        return false;
    }
}

export async function quitApp(): Promise<void> {
    if (!isTauri()) return;
    await invoke("quit").catch((err) => log.error("IPC quit failed", err, { kind: "ipc", cmd: "quit" }));
}

export async function locate(): Promise<[number, number] | null> {
    if (!isTauri()) return null;
    try {
        return await invoke<[number, number] | null>("locate");
    } catch (err) {
        log.error("IPC locate failed", err, { kind: "ipc", cmd: "locate" });
        return null;
    }
}
