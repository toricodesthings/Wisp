import { fetchLyrics } from "../platform/lyrics.ts";
import { canFetchLyrics, parseLrc, type LyricLine } from "./lyrics.ts";

export type LyricsTrack = { title: string; artist: string; album: string; durationMs: number; sourceApp?: string };

let key = "";
let loading = $state(false);
let kind = $state<"synced" | "plain" | "instrumental" | "none" | "offline">("none");
let lines = $state.raw<LyricLine[]>([]);
let plain = $state<string[]>([]);

export const lyrics = {
    get loading() {
        return loading;
    },
    get kind() {
        return kind;
    },
    get lines() {
        return lines;
    },
    get plain() {
        return plain;
    },
    async load(track: LyricsTrack) {
        if (!canFetchLyrics(track)) {
            key = "";
            loading = false;
            kind = "none";
            lines = [];
            plain = [];
            return;
        }
        const next = `${track.title}|${track.artist}|${Math.round(track.durationMs / 1000)}`;
        if (next === key) return;
        key = next;
        loading = true;
        lines = [];
        plain = [];
        const found = await fetchLyrics(track.title, track.artist, track.album, track.durationMs);
        if (key !== next) return;
        loading = false;
        if (!found) {
            key = "";
            kind = "offline";
            return;
        }
        kind = found.kind;
        if (found.kind === "synced") lines = parseLrc(found.text);
        if (found.kind === "plain") plain = found.text.split(/\r?\n/);
    },
};
