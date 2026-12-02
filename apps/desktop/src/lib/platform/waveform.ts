import { Channel, invoke, isTauri } from "@tauri-apps/api/core";
import { createLogger } from "../log.ts";

const log = createLogger("platform:waveform");

export type VisualizerFrame = {
    bands5: [number, number, number, number, number];
    bars16: number[];
    rms: number;
};

export type WaveformSnapshot = {
    trackHash: number;
    peaks: number[];
    observed: boolean[];
};

export async function trackWaveform(trackHash: number): Promise<WaveformSnapshot | null> {
    if (!isTauri() || !trackHash) return null;
    try {
        return await invoke<WaveformSnapshot>("track_waveform", { trackHash });
    } catch (err) {
        log.error("IPC track_waveform failed", err, { kind: "ipc", cmd: "track_waveform" });
        return null;
    }
}

export function watchAudioLevels(onFrame: (frame: VisualizerFrame) => void): () => void {
    if (!isTauri()) return () => {};
    let stopped = false;
    let subId: number | null = null;
    const channel = new Channel<VisualizerFrame>();
    channel.onmessage = (frame) => {
        if (!stopped) onFrame(frame);
    };
    void invoke<number>("watch_audio_levels", { onFrame: channel })
        .then((id) => {
            if (stopped) {
                void invoke("unwatch_audio_levels", { id }).catch(() => {});
            } else {
                subId = id;
            }
        })
        .catch((err) => log.error("IPC watch_audio_levels failed", err, { kind: "ipc", cmd: "watch_audio_levels" }));
    return () => {
        stopped = true;
        if (subId !== null) {
            const id = subId;
            subId = null;
            void invoke("unwatch_audio_levels", { id }).catch(() => {});
        }
    };
}
