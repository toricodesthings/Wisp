import { Channel, invoke, isTauri } from "@tauri-apps/api/core";
import { createLogger } from "../log.ts";
import type { PowerModeId, Wire } from "../modules/system.ts";

const log = createLogger("platform:system");

export type SpeedEvent =
    | { event: "server"; city: string }
    | { event: "ping"; ms: number; jitter: number }
    | { event: "live"; phase: 1 | 2; mbps: number; progress: number }
    | { event: "done"; down: number; up: number; ping: number; jitter: number }
    | { event: "stopped"; reason: string };

export const hasSampler = () => isTauri();

export function watchSystem(onFrame: (frame: Wire) => void): () => void {
    if (!isTauri()) return () => {};
    let stopped = false;
    let subId: number | null = null;
    const channel = new Channel<Wire>();
    channel.onmessage = (frame) => {
        if (!stopped) onFrame(frame);
    };
    void invoke<number>("watch_system", { onFrame: channel })
        .then((id) => {
            if (stopped) void invoke("unwatch_system", { id }).catch(() => {});
            else subId = id;
        })
        .catch((err) => log.error("IPC watch_system failed", err, { kind: "ipc", cmd: "watch_system" }));
    return () => {
        stopped = true;
        if (subId !== null) void invoke("unwatch_system", { id: subId }).catch(() => {});
    };
}

const fire = (command: string, args?: Record<string, unknown>) => {
    if (isTauri()) {
        void invoke(command, args).catch((err) =>
            log.error(`IPC ${command} failed`, err, { kind: "ipc", cmd: command }),
        );
    }
};

export const watchNetworkDetail = (on: boolean) => fire("watch_network_detail", { on });
export const openTaskManager = () => fire("open_task_manager");
export const openDrive = (letter: string) => fire("open_drive", { letter });
export const openNetworkSettings = () => fire("open_network_settings");
export const cpuTemperature = (on: boolean) => fire("cpu_temperature", { on });

export type SensorStatus = { service: boolean; pawnio: boolean; pawnioByWisp: boolean; outdated: boolean };

export async function sensorsStatus(): Promise<SensorStatus> {
    const none = { service: false, pawnio: false, pawnioByWisp: false, outdated: false };
    if (!isTauri()) return none;
    return invoke<SensorStatus>("sensors_status").catch((err) => {
        log.error("IPC sensors_status failed", err, { kind: "ipc", cmd: "sensors_status" });
        return none;
    });
}

/** Resolves to null when done, "declined" when the Windows prompt was declined, else a one-line reason. */
export async function sensors(verb: "allow" | "remove"): Promise<string | null> {
    if (!isTauri()) return "CPU temperature needs the desktop app";
    return invoke(`sensors_${verb}`).then(
        () => null,
        (e) => {
            if (String(e) !== "declined") {
                log.error(`IPC sensors_${verb} failed`, e, { kind: "ipc", cmd: `sensors_${verb}` });
            }
            return String(e);
        },
    );
}

export async function powerMode(): Promise<PowerModeId | null> {
    if (!isTauri()) return "balanced";
    return invoke<PowerModeId | null>("power_mode").catch((err) => {
        log.error("IPC power_mode failed", err, { kind: "ipc", cmd: "power_mode" });
        return null;
    });
}

export async function setPowerMode(id: PowerModeId): Promise<boolean> {
    if (!isTauri()) return true;
    return invoke("set_power_mode", { id }).then(
        () => true,
        (err) => {
            log.error("IPC set_power_mode failed", err, { kind: "ipc", cmd: "set_power_mode" });
            return false;
        },
    );
}

export function speedTest(onEvent: (e: SpeedEvent) => void): Promise<void> {
    if (!isTauri()) {
        onEvent({ event: "stopped", reason: "the speed test needs the desktop app" });
        return Promise.resolve();
    }
    const channel = new Channel<SpeedEvent>();
    channel.onmessage = onEvent;
    return invoke<void>("speed_test", { onEvent: channel }).catch((e) => {
        log.error("IPC speed_test failed", e, { kind: "ipc", cmd: "speed_test" });
        onEvent({ event: "stopped", reason: String(e) });
    });
}

export const cancelSpeedTest = () => fire("cancel_speed_test");
