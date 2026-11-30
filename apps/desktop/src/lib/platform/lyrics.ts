import { invoke, isTauri } from "@tauri-apps/api/core";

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
    } catch {
        return null;
    }
}
