import { createLogger } from "../log.ts";
import * as api from "../platform/spotify.ts";
import type { SpotifyCard, SpotifyCmd, SpotifyPlayer, SpotifyStatus } from "../platform/spotify.ts";
import { dedupeRecentCards, quickResumeCards, type PlaylistSort } from "./spotify.ts";

const log = createLogger("spotify");

const SHELF_KEY = "wisp.spotify.shelf.v1";
const PLAYLISTS_TTL = 5 * 60_000;
const RECENT_TTL = 2 * 60_000;
const SYNC_GAP = 60_000;
const SORT_KEY = "wisp.spotify.sort.v1";
const TRACKS_TTL = 5 * 60_000;

function readSort(): PlaylistSort {
    try {
        const v = typeof localStorage === "undefined" ? null : localStorage.getItem(SORT_KEY);
        if (v === "recent" || v === "name" || v === "size") return v;
    } catch {
        // Storage may be unavailable.
    }
    return "recent";
}

function readShelf(): { playlists: SpotifyCard[]; recent: SpotifyCard[] } {
    try {
        const raw = typeof localStorage === "undefined" ? null : localStorage.getItem(SHELF_KEY);
        const v = raw ? JSON.parse(raw) : null;
        if (v && Array.isArray(v.playlists) && Array.isArray(v.recent)) return v;
    } catch {
        // Storage may be unavailable or hold stale data.
    }
    return { playlists: [], recent: [] };
}

function writeShelf() {
    try {
        if (typeof localStorage !== "undefined") localStorage.setItem(SHELF_KEY, JSON.stringify({ playlists, recent }));
    } catch {
        // Storage may be unavailable.
    }
}

const cached = readShelf();
let status = $state<SpotifyStatus | null>(null);
let player = $state<SpotifyPlayer | null>(null);
let playlists = $state.raw<SpotifyCard[]>(cached.playlists);
let recent = $state.raw<SpotifyCard[]>(cached.recent);
let results = $state.raw<SpotifyCard[] | null>(null);
let busy = $state(false);
let synced = $state(false);
let shelfLoading = $state(false);
let searching = $state(false);
let error = $state("");
let limitedUntil = $state(0);
let sort = $state<PlaylistSort>(readSort());
let list = $state.raw<{ uri: string; tracks: SpotifyCard[]; loading: boolean; failed: boolean } | null>(null);
const listCache = new Map<string, { at: number; snapshotId: string; tracks: SpotifyCard[] }>();
let lastSync = 0;
let playlistsAt = 0;
let recentAt = 0;
let searchTimer = 0;
let searchSeq = 0;
const searchCache = new Map<string, SpotifyCard[]>();

function fail(e: unknown) {
    const message = String(e);
    if (message.includes("rate limited")) {
        log.warn("Spotify rate limited", { kind: "ipc" }, e);
        void api.status().then((s) => (limitedUntil = s?.rateLimitedUntil ?? 0));
    } else if (message.includes("reconnect")) {
        log.warn("Spotify session requires reconnect", { kind: "ipc" }, e);
        status = status && { ...status, connected: false };
    } else if (!message.includes("cancelled")) {
        log.error("Spotify request failed", e, { kind: "ipc" });
    }
    return message;
}

let statusLoaded = false;

api.onSpotifyAuth(({ displayName, avatarUrl }) => {
    if (status) status = { ...status, connected: true, accountName: displayName, avatarUrl };
});

export const spotify = {
    /** Asks the backend for the sign-in state once, the first time a page that shows it mounts. */
    ensureStatus() {
        if (statusLoaded) return;
        statusLoaded = true;
        void api
            .status()
            .then((s) => {
                status = s;
                limitedUntil = s?.rateLimitedUntil ?? 0;
            })
            .catch((err) => log.error("Spotify status failed", err, { kind: "ipc", cmd: "spotify_status" }));
    },
    get status() {
        return status;
    },
    get connected() {
        return status?.connected ?? false;
    },
    get player() {
        return player;
    },
    get playlists() {
        return playlists;
    },
    get recent() {
        return recent;
    },
    get quickResume() {
        return quickResumeCards(playlists, recent);
    },
    get results() {
        return results;
    },
    get syncing() {
        return (status?.connected ?? false) && !synced;
    },
    get shelfLoading() {
        return shelfLoading;
    },
    get searching() {
        return searching;
    },
    get busy() {
        return busy;
    },
    get error() {
        return error;
    },
    get limitedUntil() {
        return limitedUntil;
    },
    get sort() {
        return sort;
    },
    set sort(next: PlaylistSort) {
        sort = next;
        try {
            if (typeof localStorage !== "undefined") localStorage.setItem(SORT_KEY, next);
        } catch {
            // Storage may be unavailable.
        }
    },
    get list() {
        return list;
    },
    /** A changed `snapshotId` means the playlist was edited since its tracks were cached. */
    async openList(uri: string, snapshotId = "") {
        const hit = listCache.get(uri);
        if (hit && hit.snapshotId === snapshotId && Date.now() - hit.at < TRACKS_TTL) {
            list = { uri, tracks: hit.tracks, loading: false, failed: false };
            return;
        }
        list = { uri, tracks: [], loading: true, failed: false };
        try {
            const tracks = await api.playlist(uri);
            listCache.set(uri, { at: Date.now(), snapshotId, tracks });
            if (list?.uri === uri) list = { uri, tracks, loading: false, failed: false };
        } catch (e) {
            if (!String(e).includes("not shared")) error = fail(e);
            if (list?.uri === uri) list = { uri, tracks: [], loading: false, failed: true };
        }
    },
    closeList() {
        list = null;
    },
    async connect(customClientId?: string) {
        busy = true;
        error = "";
        try {
            status = await api.connect(customClientId);
        } catch (e) {
            error = fail(e);
        } finally {
            busy = false;
        }
    },
    cancel() {
        void api.cancelConnect();
    },
    clearError() {
        error = "";
    },
    reopen() {
        void api.reopenBrowser().catch((err) => log.error("Spotify reopen browser failed", err, { kind: "ipc" }));
    },
    openDashboard() {
        void api.openDashboard().catch((err) => log.error("Spotify open dashboard failed", err, { kind: "ipc" }));
    },
    async disconnect() {
        await api.disconnect().catch((err) => log.error("Spotify disconnect failed", err, { kind: "ipc" }));
        status = status && { ...status, connected: false, accountName: "", avatarUrl: "", customClientId: false };
        player = null;
        synced = false;
        playlists = [];
        recent = [];
        writeShelf();
    },
    async sync(force = false) {
        if (!status?.connected || (!force && Date.now() - lastSync < SYNC_GAP)) return;
        lastSync = Date.now();
        try {
            player = await api.syncPlayer();
        } catch (e) {
            error = fail(e);
        } finally {
            synced = true;
        }
    },
    async loadShelf() {
        if (!status?.connected) return;
        const now = Date.now();
        const due = now - playlistsAt > PLAYLISTS_TTL || now - recentAt > RECENT_TTL;
        if (due) shelfLoading = true;
        try {
            if (now - playlistsAt > PLAYLISTS_TTL) {
                playlistsAt = now;
                playlists = await api.browse("playlists");
            }
            if (now - recentAt > RECENT_TTL) {
                recentAt = now;
                recent = dedupeRecentCards(await api.browse("recent"));
            }
            writeShelf();
        } catch (e) {
            error = fail(e);
        } finally {
            shelfLoading = false;
        }
    },
    async transport(cmd: SpotifyCmd) {
        if (cmd.type === "seek" && player) {
            const clamped =
                player.durationMs > 0 ? Math.min(player.durationMs, Math.max(0, cmd.ms)) : Math.max(0, cmd.ms);
            player = { ...player, progressMs: clamped, timestamp: Date.now() };
        }
        try {
            await api.transport(cmd);
            setTimeout(() => void this.sync(true), 600);
        } catch (e) {
            error = fail(e);
        }
    },
    play(uri: string) {
        return this.transport({ type: "play", uri });
    },
    playAt(context: string, uri: string) {
        return this.transport({ type: "playAt", context, uri });
    },
    // shortcut: an item ahead of user-queued tracks plays within the context, skipping them; walk Next if that matters.
    playQueued(index: number, uri: string) {
        if (index === 0) return this.transport({ type: "next" });
        const context = player?.contextUri;
        return context ? this.playAt(context, uri) : this.play(uri);
    },
    async shuffle(context: string) {
        await api
            .transport({ type: "shuffle", on: true })
            .catch((err) => log.warn("Spotify shuffle failed", { kind: "ipc" }, err));
        return this.play(context);
    },
    async toggleSaved() {
        if (!player?.trackUri) return;
        const save = !player.liked;
        player = { ...player, liked: save };
        const ok = await api.toggleSaved(player.trackUri, save).catch((err) => {
            log.error("Spotify toggleSaved failed", err, { kind: "ipc" });
            return false;
        });
        if (!ok && player) player = { ...player, liked: !save };
    },
    query(text: string) {
        clearTimeout(searchTimer);
        const q = text.trim();
        const seq = ++searchSeq;
        if (q.length < 2) {
            results = null;
            searching = false;
            return;
        }
        searching = true;
        searchTimer = window.setTimeout(async () => {
            const hit = searchCache.get(q);
            const found = hit ?? (await api.search(q).catch((e) => ((error = fail(e)), null)));
            if (seq === searchSeq) searching = false;
            if (seq !== searchSeq || !found) return;
            if (!hit) {
                searchCache.set(q, found);
                if (searchCache.size > 20) searchCache.delete(searchCache.keys().next().value!);
            }
            results = found;
        }, 320);
    },
    async queue(): Promise<SpotifyCard[]> {
        return api.browse("queue").catch((e) => ((error = fail(e)), []));
    },
};
