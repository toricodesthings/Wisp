import { invoke, isTauri } from "@tauri-apps/api/core";
import { listen } from "@tauri-apps/api/event";

const fit = (width: number, height: number) => invoke("fit", { width, height }).catch(console.error);

export function fitWindow(el: HTMLElement) {
    if (!isTauri()) return;
    // A hidden webview may never deliver ResizeObserver callbacks, and the window only shows after the first fit.
    fit(el.offsetWidth, el.offsetHeight);
    const observer = new ResizeObserver(([entry]) => {
        const [box] = entry.borderBoxSize;
        fit(box.inlineSize, box.blockSize);
    });
    observer.observe(el);
    return () => observer.disconnect();
}

export function holdFocus(on: boolean) {
    if (!isTauri()) return;
    void invoke("focus", { on }).catch(console.error);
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
    void invoke("watch_outside", { on }).catch(console.error);
}

export function onOutside(handler: () => void) {
    if (!isTauri()) return;
    const off = listen("outside", handler);
    return () => void off.then((unlisten) => unlisten());
}

export function watchTyping(on: boolean) {
    if (!isTauri()) return;
    void invoke("watch_typing", { on }).catch(console.error);
}

export function onDesktopTyping(handler: () => void) {
    if (!isTauri()) return;
    const off = listen("desktop-typing", handler);
    return () => void off.then((unlisten) => unlisten());
}

export function followCursor(on: boolean) {
    if (!isTauri()) return;
    void invoke("follow_cursor", { on }).catch(console.error);
}

export function onCursor(handler: (x: number, y: number) => void) {
    if (!isTauri()) return;
    const off = listen<[number, number]>("cursor", (event) => handler(event.payload[0], event.payload[1]));
    return () => void off.then((unlisten) => unlisten());
}

export function setHideFullscreen(on: boolean) {
    if (!isTauri()) return;
    void invoke("set_hide_fullscreen", { on }).catch(console.error);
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
    } catch {
        return 0;
    }
}

export async function autostart(enabled?: boolean): Promise<boolean> {
    if (!isTauri()) return false;
    try {
        return await invoke<boolean>("autostart", { enabled: enabled ?? null });
    } catch {
        return false;
    }
}

export async function quitApp(): Promise<void> {
    if (!isTauri()) return;
    await invoke("quit").catch(console.error);
}

export async function locate(): Promise<[number, number] | null> {
    if (!isTauri()) return null;
    try {
        return await invoke<[number, number] | null>("locate");
    } catch {
        return null;
    }
}
