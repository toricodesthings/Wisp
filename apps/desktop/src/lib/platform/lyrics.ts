import { invoke, isTauri } from "@tauri-apps/api/core";
import { createLogger } from "../log.ts";

const log = createLogger("platform:lyrics");

export type LyricsPayload = { kind: "synced" | "plain" | "instrumental" | "none"; text: string };

export async function fetchLyrics(
    title: string,
    artist: string,
    album: string,
    durationMs: number,
): Promise<LyricsPayload | null> {
    if (!isTauri()) return null;
    try {
        return await invoke<LyricsPayload>("fetch_lyrics", {
            title,
            artist,
            album: album || null,
            durationMs: durationMs > 0 ? durationMs : null,
        });
    } catch (err) {
        log.error("IPC fetch_lyrics failed", err, { kind: "ipc", cmd: "fetch_lyrics" });
        return null;
    }
}
