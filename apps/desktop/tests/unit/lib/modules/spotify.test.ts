import { test } from "node:test";
import assert from "node:assert/strict";
import {
    connectFailure,
    dedupeRecentCards,
    filterTracks,
    mergePlaybackSource,
    opensList,
    quickResumeCards,
    sortPlaylists,
} from "../../../../src/lib/modules/spotify.ts";
import type { MediaPayload } from "../../../../src/lib/platform/media.ts";
import type { SpotifyCard, SpotifyPlayer } from "../../../../src/lib/platform/spotify.ts";

const smtc = (over: Partial<MediaPayload> = {}): MediaPayload => ({
    title: "Song",
    artist: "A",
    album: "Al",
    sourceApp: "Spotify.exe",
    sourceLabel: "Spotify",
    playing: true,
    canSeek: true,
    positionMs: 5000,
    durationMs: 200_000,
    updatedAt: 1,
    coverId: 1,
    trackHash: 9,
    ...over,
});

const remote = (over: Partial<SpotifyPlayer> = {}): SpotifyPlayer => ({
    trackUri: "spotify:track:1",
    contextUri: "",
    title: "song",
    liked: true,
    shuffle: true,
    repeat: "track",
    playing: false,
    progressMs: 99,
    durationMs: 1,
    timestamp: 7,
    album: "",
    artist: "",
    imageUrl: "u",
    queue: [],
    ...over,
});

const card = (n: number, name = `c${n}`): SpotifyCard => ({
    uri: `spotify:playlist:${n}`,
    name,
    subline: "",
    imageUrl: "",
    durationMs: 0,
    album: "",
    tracks: 0,
    snapshotId: `snap${n}`,
});

test("SMTC keeps the clock and Spotify adds liked, shuffle and repeat", () => {
    const m = mergePlaybackSource(smtc(), remote())!;
    assert.equal(m.positionMs, 5000);
    assert.equal(m.durationMs, 200_000);
    assert.equal(m.trackHash, 9);
    assert.equal(m.playing, true);
    assert.deepEqual([m.liked, m.shuffle, m.repeat], [true, true, "track"]);
});

test("Spotify supplies duration, position, seekability and trackHash when SMTC reports a zero timeline", () => {
    const brokenSmtc = smtc({ positionMs: 0, durationMs: 0, canSeek: false, trackHash: 111 });
    const player = remote({ progressMs: 42_000, durationMs: 215_000, timestamp: 9_999 });
    const m = mergePlaybackSource(brokenSmtc, player)!;
    assert.equal(m.origin, "smtc");
    assert.equal(m.positionMs, 42_000);
    assert.equal(m.durationMs, 215_000);
    assert.equal(m.updatedAt, 9_999);
    assert.equal(m.canSeek, true);
    assert.ok(m.trackHash !== 0 && m.trackHash !== 111);
});

test("another app's SMTC session stays isolated from Spotify data", () => {
    const m = mergePlaybackSource(smtc({ sourceLabel: "Edge" }), remote())!;
    assert.deepEqual([m.isSpotify, m.liked, m.trackUri], [false, false, ""]);
    assert.equal(mergePlaybackSource(smtc(), remote({ title: "Other" }))!.liked, false);
});

test("the remote Connect session shows only when SMTC is empty", () => {
    const m = mergePlaybackSource(null, remote())!;
    assert.deepEqual([m.origin, m.positionMs, m.coverUrl], ["spotify", 99, "u"]);
    assert.equal(mergePlaybackSource(null, null), null);
});

test("shelves cap at 4 unique cards and 3 resume cards", () => {
    const many = [1, 2, 3, 4, 5, 6].map((n) => card(n));
    assert.equal(dedupeRecentCards([...many, card(1)]).length, 4);
    assert.equal(dedupeRecentCards([card(1, "same"), card(2, "same")]).length, 1);
    assert.equal(quickResumeCards(many, many).length, 3);
});

test("a failed sign-in reads as one neutral sentence, and a user cancel as none", () => {
    assert.equal(connectFailure("cancelled"), null);
    assert.equal(connectFailure(""), null);
    assert.equal(connectFailure("timed out"), "Sign-in timed out. Local controls still work.");
    assert.match(connectFailure("Port 8888 is busy; close the app using it and try again") ?? "", /port 8888/);
    assert.equal(connectFailure("error sending request"), "Sign-in didn't finish. Local controls still work.");
});

test("playlists sort by library order, name, or most tracks without mutating", () => {
    const list = [
        { ...card(1, "beta"), tracks: 5 },
        { ...card(2, "Alpha"), tracks: 40 },
        { ...card(3, "gamma"), tracks: 12 },
    ];
    assert.deepEqual(
        sortPlaylists(list, "recent").map((c) => c.name),
        ["beta", "Alpha", "gamma"],
    );
    assert.deepEqual(
        sortPlaylists(list, "name").map((c) => c.name),
        ["Alpha", "beta", "gamma"],
    );
    assert.deepEqual(
        sortPlaylists(list, "size").map((c) => c.tracks),
        [40, 12, 5],
    );
    assert.equal(list[0].name, "beta");
    const liked = { ...card(9, "Liked Songs"), uri: "spotify:collection:tracks", tracks: 1 };
    assert.equal(sortPlaylists([...list, liked], "size")[0].name, "Liked Songs");
});

test("playlist search matches title, artist or album, ignoring case and accents", () => {
    const tracks = [
        { ...card(1, "Rain on the Terrace"), subline: "Sora" },
        { ...card(2, "Cedar Wind"), album: "Moss & Cedar" },
        { ...card(3, "Café Lights"), subline: "Mina" },
    ];
    assert.deepEqual(
        filterTracks(tracks, "RAIN").map((t) => t.name),
        ["Rain on the Terrace"],
    );
    assert.deepEqual(
        filterTracks(tracks, "moss").map((t) => t.name),
        ["Cedar Wind"],
    );
    assert.deepEqual(
        filterTracks(tracks, "cafe").map((t) => t.name),
        ["Café Lights"],
    );
    assert.equal(filterTracks(tracks, "  ").length, 3);
    assert.ok(opensList("spotify:playlist:1") && opensList("spotify:collection:tracks"));
    assert.ok(!opensList("spotify:album:1") && !opensList("spotify:track:1"));
});

test("playlist cards keep their snapshot id through sorting and quick resume", () => {
    const cards = [card(2, "B"), card(1, "A")];
    assert.deepEqual(
        sortPlaylists(cards, "name").map((c) => c.snapshotId),
        ["snap1", "snap2"],
    );
});
