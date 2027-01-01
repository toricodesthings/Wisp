import { Channel, invoke, isTauri } from "@tauri-apps/api/core";
import { createLogger } from "../log.ts";

const log = createLogger("platform:update");

/** Only the installed app updates. */
export const updatable = () => isTauri();

export async function checkUpdate(): Promise<string | null> {
    if (!isTauri()) return null;
    try {
        return await invoke<string | null>("update_check");
    } catch (err) {
        log.warn("IPC update_check failed", { kind: "ipc", cmd: "update_check" }, err);
        throw err;
    }
}

async function run(cmd: "update_download" | "update_apply", args?: Record<string, unknown>): Promise<void> {
    if (!isTauri()) return;
    try {
        await invoke(cmd, args);
    } catch (err) {
        log.warn(`IPC ${cmd} failed`, { kind: "ipc", cmd }, err);
        throw err;
    }
}

export const downloadUpdate = (onProgress: (fraction: number) => void) =>
    run("update_download", isTauri() ? { progress: new Channel<number>(onProgress) } : undefined);
export const applyUpdate = () => run("update_apply");
