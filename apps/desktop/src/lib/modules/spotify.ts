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

/** Local SMTC is the real-time clock when present; Spotify's snapshot adds extras and backfills missing SMTC timelines. */
export function mergePlaybackSource(smtc: MediaPayload | null, remote: SpotifyPlayer | null): Playback | null {
    if (smtc) {
        const spotify = smtc.sourceLabel === "Spotify";
        const extra = spotify && remote && same(remote.title, smtc.title) ? remote : null;
        const useRemoteClock = smtc.durationMs <= 0 && extra !== null && extra.durationMs > 0;
        const durationMs = useRemoteClock ? extra.durationMs : smtc.durationMs;
        return {
            origin: "smtc",
            isSpotify: spotify,
            title: smtc.title,
            artist: smtc.artist,
            album: smtc.album || (extra?.album ?? ""),
            sourceApp: smtc.sourceApp,
            sourceLabel: smtc.sourceLabel,
            playing: smtc.playing,
            canSeek: smtc.canSeek || useRemoteClock,
            positionMs: useRemoteClock ? extra.progressMs : smtc.positionMs,
            durationMs,
            updatedAt: useRemoteClock ? extra.timestamp : smtc.updatedAt,
            trackHash: useRemoteClock ? trackHash(smtc.title, smtc.artist, durationMs) : smtc.trackHash,
            coverUrl: "",
            trackUri: extra?.trackUri ?? "",
            liked: extra?.liked ?? false,
            shuffle: extra?.shuffle ?? false,
            repeat: extra?.repeat ?? "off",
            queue: extra?.queue ?? [],
        };
    }
    if (!remote) return null;
    return {
        origin: "spotify",
        isSpotify: true,
        title: remote.title,
        artist: remote.artist,
        album: remote.album,
        sourceApp: "",
        sourceLabel: "Spotify",
        playing: remote.playing,
        canSeek: true,
        positionMs: remote.progressMs,
        durationMs: remote.durationMs,
        updatedAt: remote.timestamp,
        trackHash: trackHash(remote.title, remote.artist, remote.durationMs),
        coverUrl: remote.imageUrl,
        trackUri: remote.trackUri,
        liked: remote.liked,
        shuffle: remote.shuffle,
        repeat: remote.repeat,
        queue: remote.queue,
    };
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

/** One calm sentence for a failed sign-in, or null when the user cancelled it themselves. */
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

/** Tracks whose title, artist or album contain the query, ignoring case and accents. */
export function filterTracks(tracks: readonly SpotifyCard[], query: string): SpotifyCard[] {
    const fold = (t: string) => t.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();
    const q = fold(query.trim());
    if (!q) return [...tracks];
    return tracks.filter((t) => fold(`${t.name} ${t.subline} ${t.album}`).includes(q));
}

/** Playlists (and Liked Songs) open into a track list; everything else just plays. */
export const opensList = (uri: string) => uri.startsWith("spotify:playlist:") || uri === LIKED;
