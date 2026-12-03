import { invoke, isTauri } from "@tauri-apps/api/core";
import { listen } from "@tauri-apps/api/event";

export type SpotifyStatus = {
    connected: boolean;
    accountName: string;
    avatarUrl: string;
    customClientId: boolean;
    hasClientId: boolean;
    needsCustomClientId: boolean;
    rateLimitedUntil: number;
};

export type SpotifyCard = {
    uri: string;
    name: string;
    subline: string;
    imageUrl: string;
    durationMs: number;
    album: string;
    tracks: number;
    snapshotId: string;
};

export type SpotifyPlayer = {
    trackUri: string;
    contextUri: string;
    title: string;
    liked: boolean;
    shuffle: boolean;
    repeat: "off" | "context" | "track";
    playing: boolean;
    progressMs: number;
    durationMs: number;
    timestamp: number;
    album: string;
    artist: string;
    imageUrl: string;
    queue: SpotifyCard[];
};

export type SpotifyCmd =
    | { type: "play"; uri: string }
    | { type: "playAt"; context: string; uri: string }
    | { type: "toggle"; playing: boolean }
    | { type: "next" }
    | { type: "previous" }
    | { type: "seek"; ms: number }
    | { type: "shuffle"; on: boolean }
    | { type: "repeat"; mode: SpotifyPlayer["repeat"] };

export type BrowseKind = "recent" | "playlists" | "queue";

export const status = () => (isTauri() ? invoke<SpotifyStatus>("spotify_status") : Promise.resolve(null));
export const connect = (customClientId?: string) => invoke<SpotifyStatus>("spotify_connect", { customClientId });
export const reopenBrowser = () => invoke<void>("spotify_reopen_browser");
export const openDashboard = () => invoke<void>("spotify_open_dashboard");
export const cancelConnect = () => invoke<void>("spotify_cancel_connect");
export const disconnect = () => invoke<void>("spotify_disconnect");
export const syncPlayer = () => invoke<SpotifyPlayer | null>("spotify_sync_player");
export const toggleSaved = (trackUri: string, save: boolean) =>
    invoke<boolean>("spotify_toggle_saved", { trackUri, save });
export const transport = (cmd: SpotifyCmd) => invoke<void>("spotify_transport", { cmd });
export const browse = (kind: BrowseKind) => invoke<SpotifyCard[]>("spotify_browse", { kind });
export const playlist = (uri: string) => invoke<SpotifyCard[]>("spotify_playlist", { uri });
export const search = (query: string) => invoke<SpotifyCard[]>("spotify_search", { query });

export function onSpotifyAuth(handler: (who: { displayName: string; avatarUrl: string }) => void) {
    if (!isTauri()) return;
    const off = listen<{ displayName: string; avatarUrl: string }>("spotify-auth", (e) => handler(e.payload));
    return () => void off.then((unlisten) => unlisten());
}
