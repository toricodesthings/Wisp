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

export async function installUpdate(): Promise<void> {
    if (!isTauri()) return;
    try {
        await invoke("update_install");
    } catch (err) {
        log.warn("IPC update_install failed", { kind: "ipc", cmd: "update_install" }, err);
        throw err;
    }
}
