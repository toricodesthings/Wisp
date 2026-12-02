import { invoke, isTauri } from "@tauri-apps/api/core";
import { listen } from "@tauri-apps/api/event";
import { createLogger } from "../log.ts";

const log = createLogger("platform:sound");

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
    } catch (err) {
        log.error("IPC sound_state failed", err, { kind: "ipc", cmd: "sound_state" });
        return null;
    }
}

export async function setOutput(id: string): Promise<boolean> {
    if (!isTauri()) return true;
    try {
        await invoke("set_output", { id });
        return true;
    } catch (err) {
        log.error("IPC set_output failed", err, { kind: "ipc", cmd: "set_output" });
        return false;
    }
}

export async function setVolume(v: number): Promise<void> {
    if (!isTauri()) return;
    await invoke("set_volume", { v }).catch((err) =>
        log.error("IPC set_volume failed", err, { kind: "ipc", cmd: "set_volume" }),
    );
}

export async function setMute(on: boolean): Promise<void> {
    if (!isTauri()) return;
    await invoke("set_mute", { on }).catch((err) =>
        log.error("IPC set_mute failed", err, { kind: "ipc", cmd: "set_mute" }),
    );
}
