import { invoke, isTauri } from "@tauri-apps/api/core";
import { listen } from "@tauri-apps/api/event";
import { createLogger } from "../log.ts";

const log = createLogger("platform:backdrop");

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
    } catch (err) {
        log.error("IPC backdrop_state failed", err, { kind: "ipc", cmd: "backdrop_state" });
        return null;
    }
}

export function updateBackdrop(shape: BackdropShape) {
    if (!isTauri()) return;
    void invoke("backdrop_update", shape).catch((err) =>
        log.error("IPC backdrop_update failed", err, { kind: "ipc", cmd: "backdrop_update" }),
    );
}

export function onBackdrop(handler: (snapshot: BackdropSnapshot) => void): (() => void) | undefined {
    if (!isTauri()) return;
    const off = listen<BackdropSnapshot>("backdrop", (event) => handler(event.payload));
    return () => void off.then((unlisten) => unlisten());
}
