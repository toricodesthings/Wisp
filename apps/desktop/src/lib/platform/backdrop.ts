import { invoke, isTauri } from "@tauri-apps/api/core";
import { listen } from "@tauri-apps/api/event";

export type BackdropSnapshot = {
    liveBlur: boolean;
    darkUrl: string | null;
    lightUrl: string | null;
    transparencyEnabled: boolean;
};

export type BackdropShape = {
    width: number;
    height: number;
    radius: number;
    unfold: boolean;
    instant: boolean;
    active: boolean;
};

export async function backdropState(): Promise<BackdropSnapshot | null> {
    if (!isTauri()) return null;
    try {
        return await invoke<BackdropSnapshot>("backdrop_state");
    } catch {
        return null;
    }
}

export function updateBackdrop(shape: BackdropShape) {
    if (!isTauri()) return;
    void invoke("backdrop_update", shape).catch(console.error);
}

export function onBackdrop(handler: (snapshot: BackdropSnapshot) => void): (() => void) | undefined {
    if (!isTauri()) return;
    const off = listen<BackdropSnapshot>("backdrop", (event) => handler(event.payload));
    return () => void off.then((unlisten) => unlisten());
}
