import { invoke, isTauri } from "@tauri-apps/api/core";
import { createLogger } from "../log.ts";

const log = createLogger("platform:update");

export async function checkUpdate(): Promise<string | null> {
    if (!isTauri()) return null;
    try {
        return await invoke<string | null>("update_check");
    } catch (err) {
        log.warn("IPC update_check failed", { kind: "ipc", cmd: "update_check" }, err);
        throw err;
    }
}

async function run(cmd: "update_download" | "update_apply"): Promise<void> {
    if (!isTauri()) return;
    try {
        await invoke(cmd);
    } catch (err) {
        log.warn(`IPC ${cmd} failed`, { kind: "ipc", cmd }, err);
        throw err;
    }
}

export const downloadUpdate = () => run("update_download");
export const applyUpdate = () => run("update_apply");
