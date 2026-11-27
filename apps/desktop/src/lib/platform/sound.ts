import { invoke, isTauri } from "@tauri-apps/api/core";
import { listen } from "@tauri-apps/api/event";

export type AudioDevice = {
    id: string;
    name: string;
    detail: string;
    kind: "headphones" | "monitor" | "speaker";
};

export type SoundPayload = {
    devices: AudioDevice[];
    current: string;
    volume: number;
    muted: boolean;
};

export function onSound(handler: (state: SoundPayload) => void) {
    if (!isTauri()) return;
    const off = listen<SoundPayload>("sound", (event) => handler(event.payload));
    return () => void off.then((unlisten) => unlisten());
}

export async function getSoundState(): Promise<SoundPayload | null> {
    if (!isTauri()) return null;
    try {
        return await invoke<SoundPayload>("sound_state");
    } catch {
        return null;
    }
}

export async function setOutput(id: string): Promise<boolean> {
    if (!isTauri()) return true;
    try {
        await invoke("set_output", { id });
        return true;
    } catch {
        return false;
    }
}

export async function setVolume(v: number): Promise<void> {
    if (!isTauri()) return;
    await invoke("set_volume", { v }).catch(console.error);
}

export async function setMute(on: boolean): Promise<void> {
    if (!isTauri()) return;
    await invoke("set_mute", { on }).catch(console.error);
}
