import { invoke, isTauri } from "@tauri-apps/api/core";
import { listen } from "@tauri-apps/api/event";

export type MediaPayload = {
    title: string;
    artist: string;
    playing: boolean;
    positionMs: number;
    durationMs: number;
    updatedAt: number;
    coverId: number;
};

export type MediaAction = "previous" | "toggle" | "next";

export function onMedia(handler: (state: MediaPayload | null) => void) {
    if (!isTauri()) return;
    const off = listen<MediaPayload | null>("media", (event) => handler(event.payload ?? null));
    return () => void off.then((unlisten) => unlisten());
}

export async function control(action: MediaAction): Promise<void> {
    if (!isTauri()) return;
    await invoke("media_control", { action }).catch(console.error);
}

export async function cover(): Promise<Blob | null> {
    if (!isTauri()) return null;
    try {
        const bytes = await invoke<ArrayBuffer>("media_cover");
        if (!bytes || bytes.byteLength === 0) return null;
        return new Blob([bytes]);
    } catch {
        return null;
    }
}
