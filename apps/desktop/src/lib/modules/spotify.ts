import type { MediaPayload } from "../platform/media.ts";
import type { SpotifyCard, SpotifyPlayer } from "../platform/spotify.ts";
import { trackHash } from "./media.ts";

export type Playback = Omit<MediaPayload, "coverId"> & {
    origin: "smtc" | "spotify";
    isSpotify: boolean;
    coverUrl: string;
    trackUri: string;
    liked: boolean;
    shuffle: boolean;
    repeat: SpotifyPlayer["repeat"];
    queue: SpotifyCard[];
};

const same = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();

function timeline(smtc: MediaPayload, extra: SpotifyPlayer | null) {
    if (smtc.durationMs <= 0 && extra && extra.durationMs > 0) {
        return {
            canSeek: true,
            positionMs: extra.progressMs,
            durationMs: extra.durationMs,
            updatedAt: extra.timestamp,
            trackHash: trackHash(smtc.title, smtc.artist, extra.durationMs),
        };
    }
    const { canSeek, positionMs, durationMs, updatedAt, trackHash: hash } = smtc;
    return { canSeek, positionMs, durationMs, updatedAt, trackHash: hash };
}

const NO_EXTRAS = { trackUri: "", liked: false, shuffle: false, repeat: "off", queue: [] } as const;

function extras(extra: SpotifyPlayer | null) {
    if (!extra) return { ...NO_EXTRAS, queue: [] };
    const { trackUri, liked, shuffle, repeat, queue } = extra;
    return { trackUri, liked, shuffle, repeat, queue };
}

function fromLocal(smtc: MediaPayload, remote: SpotifyPlayer | null): Playback {
    const isSpotify = smtc.sourceLabel === "Spotify";
    const extra = isSpotify && remote && same(remote.title, smtc.title) ? remote : null;
    const { title, artist, sourceApp, sourceLabel, playing } = smtc;
    return {
        origin: "smtc",
        isSpotify,
        title,
        artist,
        album: smtc.album || (extra?.album ?? ""),
        sourceApp,
        sourceLabel,
        playing,
        coverUrl: "",
        ...timeline(smtc, extra),
        ...extras(extra),
    };
}

function fromRemote(remote: SpotifyPlayer): Playback {
    const { title, artist, album, playing, durationMs } = remote;
    return {
        origin: "spotify",
        isSpotify: true,
        title,
        artist,
        album,
        sourceApp: "",
        sourceLabel: "Spotify",
        playing,
        canSeek: true,
        positionMs: remote.progressMs,
        durationMs,
        updatedAt: remote.timestamp,
        trackHash: trackHash(title, artist, durationMs),
        coverUrl: remote.imageUrl,
        ...extras(remote),
    };
}

/** Local SMTC is the real-time clock when present; Spotify's snapshot adds extras and backfills missing SMTC timelines. */
export function mergePlaybackSource(smtc: MediaPayload | null, remote: SpotifyPlayer | null): Playback | null {
    if (smtc) return fromLocal(smtc, remote);
    return remote ? fromRemote(remote) : null;
}

function unique(cards: readonly SpotifyCard[], limit: number): SpotifyCard[] {
    const seen = new Set<string>();
    const out: SpotifyCard[] = [];
    for (const card of cards) {
        const key = `${card.name}|${card.subline}`.toLowerCase();
        if (seen.has(card.uri) || seen.has(key)) continue;
        seen.add(card.uri);
        seen.add(key);
        out.push(card);
        if (out.length === limit) break;
    }
    return out;
}

export const dedupeRecentCards = (items: readonly SpotifyCard[]) => unique(items, 4);

export const quickResumeCards = (playlists: readonly SpotifyCard[], recent: readonly SpotifyCard[]) =>
    unique([...playlists, ...recent], 3);

export function connectFailure(error: string): string | null {
    if (!error || error === "cancelled") return null;
    if (error.includes("timed out")) return "Sign-in timed out. Local controls still work.";
    if (error.includes("is busy")) return "Another app is using port 8888. Close it, then try again.";
    if (error.includes("browser")) return "Wisp couldn't open your browser. Local controls still work.";
    return "Sign-in didn't finish. Local controls still work.";
}

export type PlaylistSort = "recent" | "name" | "size";

const LIKED = "spotify:collection:tracks";

/** Spotify's own library order is "recent"; Liked Songs stays pinned first, like in Spotify. */
export function sortPlaylists(cards: readonly SpotifyCard[], sort: PlaylistSort): SpotifyCard[] {
    const rest = cards.filter((c) => c.uri !== LIKED);
    if (sort === "name") rest.sort((a, b) => a.name.localeCompare(b.name, undefined, { sensitivity: "base" }));
    if (sort === "size") rest.sort((a, b) => b.tracks - a.tracks);
    return [...cards.filter((c) => c.uri === LIKED), ...rest];
}

export function filterTracks(tracks: readonly SpotifyCard[], query: string): SpotifyCard[] {
    const fold = (t: string) => t.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();
    const q = fold(query.trim());
    if (!q) return [...tracks];
    return tracks.filter((t) => fold(`${t.name} ${t.subline} ${t.album}`).includes(q));
}

export const opensList = (uri: string) => uri.startsWith("spotify:playlist:") || uri === LIKED;
