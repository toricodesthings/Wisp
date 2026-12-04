export type LyricLine = { timeMs: number; text: string };

const GAP_MS = 10_000;
const TAG = /\[(\d+):(\d{2})(?:[.:](\d{1,3}))?\]/y;
const FRACTION_SCALE = [1, 100, 10, 1];

export function parseLrc(raw: string): LyricLine[] {
    let offset = 0;
    const found: LyricLine[] = [];
    for (const line of raw.split(/\r?\n/)) {
        const meta = /^\[offset:\s*([+-]?\d+)\]/i.exec(line);
        if (meta) {
            offset = Number(meta[1]);
            continue;
        }
        const times: number[] = [];
        let end = 0;
        TAG.lastIndex = 0;
        for (let m = TAG.exec(line); m; m = TAG.exec(line)) {
            const frac = m[3] ? Number(m[3]) * FRACTION_SCALE[m[3].length] : 0;
            times.push(Number(m[1]) * 60_000 + Number(m[2]) * 1000 + frac);
            end = TAG.lastIndex;
        }
        if (times.length === 0) continue;
        const text = line.slice(end).trim();
        for (const t of times) found.push({ timeMs: Math.max(0, t - offset), text });
    }
    found.sort((a, b) => a.timeMs - b.timeMs);
    const lines: LyricLine[] = [];
    for (const [i, line] of found.entries()) {
        if (line.text) lines.push(line);
        else if ((found[i + 1]?.timeMs ?? Infinity) - line.timeMs > GAP_MS && found[i + 1]) {
            lines.push({ timeMs: line.timeMs, text: "♪" });
        }
    }
    if (lines.length > 0 && lines[0].timeMs > GAP_MS) lines.unshift({ timeMs: 0, text: "♪" });
    return lines;
}

/** Index of the line being sung at `posMs`, or -1 before the first line. */
export function activeLineIndex(lines: readonly LyricLine[], posMs: number): number {
    let lo = 0;
    let hi = lines.length - 1;
    let found = -1;
    while (lo <= hi) {
        const mid = (lo + hi) >> 1;
        if (lines[mid].timeMs <= posMs) {
            found = mid;
            lo = mid + 1;
        } else hi = mid - 1;
    }
    return found;
}

const NON_MUSIC_SOURCES = [
    "brave",
    "chrome",
    "chromium",
    "msedge",
    "firefox",
    "opera",
    "vivaldi",
    "arc",
    "zen",
    "waterfox",
    "floorp",
    "librewolf",
    "vlc",
    "mpv",
    "mpc-hc",
    "mpc-be",
    "potplayer",
];

const MAX_SONG_MS = 20 * 60_000;

/** Browsers and video players only qualify when metadata carries an album (e.g. YouTube Music / Spotify Web). */
export function canFetchLyrics(track: {
    title: string;
    artist: string;
    album: string;
    durationMs: number;
    sourceApp?: string;
}): boolean {
    if (!track.title.trim() || !track.artist.trim()) return false;
    if (track.durationMs > MAX_SONG_MS) return false;
    const app = (track.sourceApp ?? "").toLowerCase();
    if (app && NON_MUSIC_SOURCES.some((s) => app.includes(s)) && !track.album.trim()) return false;
    return true;
}
