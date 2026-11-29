import { invoke, isTauri } from "@tauri-apps/api/core";
import { listen } from "@tauri-apps/api/event";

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

export async function control(action: MediaAction): Promise<void> {
    if (!isTauri()) return;
    await invoke("media_control", { action }).catch(console.error);
}

export async function seek(positionMs: number): Promise<boolean> {
    if (!isTauri()) return false;
    try {
        return await invoke<boolean>("media_seek", { positionMs: Math.max(0, Math.round(positionMs)) });
    } catch {
        return false;
    }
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
