import { invoke, isTauri } from "@tauri-apps/api/core";
import { listen } from "@tauri-apps/api/event";
import { createLogger } from "../log.ts";

const log = createLogger("platform:media");

export type MediaPayload = {
    title: string;
    artist: string;
    album: string;
    sourceApp: string;
    sourceLabel: string;
    playing: boolean;
    canSeek: boolean;
    positionMs: number;
    durationMs: number;
    updatedAt: number;
    coverId: number;
    trackHash: number;
};

export type MediaAction = "previous" | "toggle" | "next";

export function onMedia(handler: (state: MediaPayload | null) => void) {
    if (!isTauri()) return;
    const off = listen<MediaPayload | null>("media", (event) => handler(event.payload ?? null));
    return () => void off.then((unlisten) => unlisten());
}

export async function currentMedia(): Promise<MediaPayload | null> {
    if (!isTauri()) return null;
    try {
        return await invoke<MediaPayload | null>("media_state");
    } catch (err) {
        log.error("IPC media_state failed", err, { kind: "ipc", cmd: "media_state" });
        return null;
    }
}

export async function control(action: MediaAction): Promise<void> {
    if (!isTauri()) return;
    await invoke("media_control", { action }).catch((err) =>
        log.error("IPC media_control failed", err, { kind: "ipc", cmd: "media_control", action }),
    );
}

export async function seek(positionMs: number): Promise<boolean> {
    if (!isTauri()) return false;
    try {
        return await invoke<boolean>("media_seek", { positionMs: Math.max(0, Math.round(positionMs)) });
    } catch (err) {
        log.error("IPC media_seek failed", err, { kind: "ipc", cmd: "media_seek" });
        return false;
    }
}

export async function cover(): Promise<Blob | null> {
    if (!isTauri()) return null;
    try {
        const bytes = await invoke<ArrayBuffer>("media_cover");
        if (!bytes || bytes.byteLength === 0) return null;
        return new Blob([bytes]);
    } catch (err) {
        log.error("IPC media_cover failed", err, { kind: "ipc", cmd: "media_cover" });
        return null;
    }
}
