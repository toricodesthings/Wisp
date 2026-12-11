<script lang="ts">
    import { flushSync, untrack } from "svelte";
    import { MediaQuery } from "svelte/reactivity";
    import Shelf, { type Page } from "../island/Shelf.svelte";
    import type { EmotionName } from "../mascot/rig.ts";
    import { activeLineIndex } from "../modules/lyrics.ts";
    import { lyrics } from "../modules/lyrics.svelte.ts";
    import { currentPosition, trackTiming } from "../modules/media.ts";
    import { media } from "../modules/media.svelte.ts";
    import {
        connectFailure,
        filterTracks,
        mergePlaybackSource,
        opensList,
        sortPlaylists,
        type PlaylistSort,
    } from "../modules/spotify.ts";
    import { spotify } from "../modules/spotify.svelte.ts";
    import { waveform } from "../modules/waveform.svelte.ts";
    import { holdFocus } from "../platform/window.ts";
    import type { SpotifyCard } from "../platform/spotify.ts";
    import { settings } from "../settings.svelte.ts";
    import { now } from "../tick.svelte.ts";
    import { clockText } from "../time.ts";
    import ConnectCrest from "../ui/ConnectCrest.svelte";
    import Icon from "../ui/Icon.svelte";
    import type { IconName } from "../ui/icons.ts";
    import Marquee from "../ui/Marquee.svelte";
    import Menu from "../ui/Menu.svelte";
    import MusicDock, { type MusicView } from "../ui/MusicDock.svelte";
    import Button from "../ui/primitives/Button.svelte";
    import { HoverPlate } from "../ui/primitives/hover.svelte.ts";
    import Skeleton from "../ui/primitives/Skeleton.svelte";
    import { ScrollRail } from "../ui/finance/scrollRail.svelte.ts";
    import Plate from "../ui/primitives/Plate.svelte";
    import Segmented from "../ui/primitives/Segmented.svelte";
    import Search from "../ui/Search.svelte";
    import SilkWave from "../ui/SilkWave.svelte";
    import SlumberHorizon from "../ui/SlumberHorizon.svelte";

    type Props = {
        onnavigate: (page: Page) => void;
        onlook?: (x: number | null, y?: number) => void;
        onfeel?: (emotion: EmotionName | null) => void;
    };

    let { onnavigate, onlook, onfeel }: Props = $props();

    type Filter = "recent" | "playlists" | "queue";
    const SHELVES = [
        { id: "recent", label: "Recent", icon: "history" },
        { id: "playlists", label: "Playlists", icon: "library" },
        { id: "queue", label: "Up next", icon: "queue" },
    ] as const;
    const SORTS: { id: PlaylistSort; label: string; icon: IconName }[] = [
        { id: "recent", label: "Spotify order", icon: "history" },
        { id: "name", label: "A–Z", icon: "az" },
        { id: "size", label: "Most tracks", icon: "count" },
    ];

    const rail = new ScrollRail(10);

    let view = $state<MusicView>("playing");
    let filter = $state<Filter>("playlists");
    let searchText = $state("");
    let step = $state<"ready" | "byo1" | "byo2">("ready");
    let clientId = $state("");
    let copied = $state(false);
    let confirmed = $state(false);
    let lastCustom = $state<string | undefined>();
    let clockMs = $state(Date.now());

    const session = $derived(media.session);
    const playback = $derived(mergePlaybackSource(session, spotify.player));
    const linked = $derived(spotify.connected);
    const resume = $derived(linked && spotify.quickResume.length > 0);
    const rich = $derived(Boolean(playback?.isSpotify && linked));
    const shown = $derived<"idle" | MusicView>(
        view === "connect" && !linked
            ? "connect"
            : view === "browse" && linked
              ? confirmed
                  ? "connect"
                  : "browse"
              : !playback
                ? "idle"
                : view === "lyrics"
                  ? "lyrics"
                  : "playing",
    );
    const posMs = $derived(
        playback
            ? currentPosition(
                  playback.positionMs,
                  playback.durationMs,
                  playback.updatedAt,
                  playback.playing,
                  playback.playing ? Math.max(clockMs, playback.updatedAt) : now("second").getTime(),
              )
            : 0,
    );
    const durationMs = $derived(playback?.durationMs ?? 0);
    const timing = $derived(trackTiming(posMs, durationMs));
    const coverUrl = $derived(playback?.origin === "smtc" ? media.coverUrl : playback?.coverUrl || null);
    const wash = $derived((playback?.origin === "smtc" && media.coverColor) || "var(--cover-wash)");
    const nextUp = $derived(rich ? (playback?.queue[0] ?? null) : null);
    const activeLine = $derived(activeLineIndex(lyrics.lines, posMs));
    const cards = $derived<SpotifyCard[]>(
        spotify.results ??
            (filter === "queue"
                ? (playback?.queue ?? [])
                : filter === "recent"
                  ? spotify.recent
                  : sortPlaylists(spotify.playlists, spotify.sort)),
    );
    const loadingCards = $derived(
        cards.length === 0 &&
            ((spotify.searching && spotify.results === null) || (spotify.shelfLoading && filter !== "queue")),
    );
    let opened = $state<SpotifyCard | null>(null);
    let morphUri = $state("");
    let listQuery = $state("");
    let sortOpen = $state(false);
    const sortNow = $derived(SORTS.find((o) => o.id === spotify.sort) ?? SORTS[0]);
    const listTracks = $derived(spotify.list?.uri === opened?.uri ? (spotify.list?.tracks ?? []) : []);
    const listRows = $derived.by(() => {
        const hits = new Set(filterTracks(listTracks, listQuery));
        return listTracks.map((t, i) => ({ t, n: i + 1 })).filter((r) => hits.has(r.t));
    });
    const waitSeconds = $derived(
        spotify.limitedUntil > Date.now() ? Math.ceil((spotify.limitedUntil - now("second").getTime()) / 1000) : 0,
    );
    const stale = $derived(waitSeconds > 0);
    const failure = $derived(connectFailure(spotify.error));
    const phase = $derived(
        confirmed && linked
            ? "connected"
            : spotify.busy
              ? "waiting"
              : step !== "ready"
                ? step
                : failure
                  ? "error"
                  : "ready",
    );

    const targetFeel = $derived<EmotionName | null>(
        shown === "connect"
            ? phase === "connected"
                ? "happy"
                : phase === "waiting"
                  ? "focused"
                  : "neutral"
            : shown === "idle"
              ? spotify.syncing
                  ? null
                  : "drowsy"
              : shown === "playing" || shown === "lyrics"
                ? playback?.playing
                    ? "content"
                    : null
                : "neutral",
    );

    function syncClock() {
        if (!playback?.playing || (shown !== "playing" && shown !== "lyrics")) return;
        clockMs = Date.now();
        const id = window.setInterval(() => (clockMs = Date.now()), 100);
        return () => clearInterval(id);
    }

    const waveHash = $derived(playback && durationMs > 0 ? playback.trackHash : 0);
    const wavePlaying = $derived(Boolean(session?.playing && durationMs > 0));
    function syncTrackWaveform() {
        const hash = waveHash;
        const playing = wavePlaying;
        return untrack(() => waveform.follow(hash, playing));
    }

    function syncFeel() {
        const next = targetFeel;
        untrack(() => onfeel?.(next));
        return () => untrack(() => onfeel?.(null));
    }

    // Spotify is asked on track boundaries, when SMTC omits timeline bounds, or every 8/20 s when remote-only; zero calls once folded.
    let lastHash = 0;
    const trackHash = $derived(session?.trackHash ?? 0);
    const local = $derived(session !== null);
    const noLocalDuration = $derived(Boolean(session?.sourceLabel === "Spotify" && session.durationMs <= 0));
    const remotePlaying = $derived(spotify.player?.playing ?? false);
    function syncSpotify() {
        spotify.ensureStatus();
        if (!linked) return;
        const hash = trackHash;
        const playing = session?.playing ?? remotePlaying;
        const needsClock = !local || noLocalDuration;
        let timer = 0;
        let poll = 0;
        const delay = hash !== lastHash ? 600 : 350;
        const changed = hash !== lastHash;
        if (changed) lastHash = hash;
        timer = window.setTimeout(() => {
            untrack(() => {
                void spotify.loadShelf();
                void spotify.sync(changed || needsClock);
            });
            if (needsClock) poll = window.setInterval(() => void spotify.sync(true), playing ? 8000 : 20000);
        }, delay);
        return () => {
            clearTimeout(timer);
            clearInterval(poll);
        };
    }

    function syncLyrics() {
        const p = playback;
        if (!p || settings.lyrics !== "on") return;
        const payload = {
            title: p.title,
            artist: p.artist,
            album: p.album,
            durationMs: p.durationMs,
            sourceApp: p.sourceApp,
        };
        const id = window.setTimeout(() => untrack(() => void lyrics.load(payload)), 350);
        return () => clearTimeout(id);
    }

    function control(action: "previous" | "toggle" | "next") {
        if (!playback) return;
        if (playback.origin === "smtc") return media.control(action);
        void spotify.transport(action === "toggle" ? { type: "toggle", playing: playback.playing } : { type: action });
    }

    function seek(ms: number) {
        const rounded = Math.round(ms);
        if (playback?.origin === "smtc" && session?.canSeek && session.durationMs > 0) void media.seek(rounded);
        else void spotify.transport({ type: "seek", ms: rounded });
    }

    const still = new MediaQuery("(prefers-reduced-motion: reduce)");
    const cardHover = new HoverPlate();
    const rowHover = new HoverPlate();
    const resumeHover = new HoverPlate();

    let morphing = $state(false);
    const vt = (name: string) => (morphing ? name : null);

    // Views that share pieces (art, title, transport, a playlist cover) morph them into place instead of cutting.
    function morph(update: () => void) {
        const calm = still.current || document.documentElement.dataset.calm === "true";
        if (calm || !document.startViewTransition) return update();
        morphing = true;
        flushSync();
        const transition = document.startViewTransition(() => {
            update();
            flushSync();
        });
        void transition.finished.finally(() => (morphing = false));
    }

    function go(next: MusicView) {
        morph(() => (view = next));
    }

    function openCard(card: SpotifyCard) {
        morphUri = card.uri;
        listQuery = "";
        rowHover.leave();
        void spotify.openList(card.uri, card.snapshotId);
        morph(() => (opened = card));
    }

    function closeList() {
        morph(() => {
            opened = null;
            spotify.closeList();
        });
    }

    // Keeps the sung line centred; the first placement lands instantly, later ones glide.
    function follow(index: number) {
        return (track: HTMLElement) => {
            const line = track.children[Math.max(0, index)] as HTMLElement | undefined;
            const stream = track.parentElement;
            if (!line || !stream) return;
            track.style.translate = `0 ${stream.clientHeight / 2 - (line.offsetTop + line.offsetHeight / 2)}px`;
            if (!("glide" in track.dataset)) requestAnimationFrame(() => (track.dataset.glide = ""));
        };
    }

    async function connect(custom?: string) {
        lastCustom = custom;
        await spotify.connect(custom);
        morph(() => {
            if (spotify.connected) {
                step = "ready";
                confirmed = true;
                view = "browse";
            } else if (spotify.status?.needsCustomClientId && !custom) step = "byo1";
            else step = "ready";
        });
    }

    function toStep(next: typeof step) {
        morph(() => {
            spotify.clearError();
            step = next;
        });
    }

    async function copyRedirect() {
        try {
            await navigator.clipboard.writeText(REDIRECT);
            copied = true;
        } catch {
            copied = false;
        }
    }

    const REDIRECT = "http://127.0.0.1:8888/callback";
    const validId = $derived(/^[0-9a-f]{32}$/i.test(clientId.trim()));
</script>

{#snippet art(card: SpotifyCard, morphs = false)}
    <span class="art-box">
        <span class="art-frame" style:view-transition-name={morphs ? vt("pl-cover") : null}>
            {#if card.imageUrl}
                <img class="card-art" src={card.imageUrl} alt="" loading="lazy" decoding="async" />
            {:else}
                <span class="card-art" aria-hidden="true"><Icon name="music" size={22} /></span>
            {/if}
        </span>
    </span>
{/snippet}

{#snippet railBar()}
    {#if rail.thumbHeight > 0}
        <div class="scroll-rail" aria-hidden="true">
            <div
                class={["scroll-thumb", rail.scrolling && "active"]}
                style:height="{rail.thumbHeight}px"
                style:transform="translateY({rail.thumbTop}px)"
            ></div>
        </div>
    {/if}
{/snippet}

{#snippet trackRow(t: SpotifyCard, n: number, live: boolean, onplay: () => void)}
    <button
        type="button"
        class={["trk", live && "live"]}
        aria-label="Play {t.name} by {t.subline}"
        onpointerenter={rowHover.enter}
        onclick={onplay}
    >
        <span class="ix">
            {#if live}
                <Icon name="wave" size={13} />
            {:else}
                <span class="num">{n}</span><span class="cue"><Icon name="play" size={12} /></span>
            {/if}
        </span>
        {#if t.imageUrl}
            <img class="trk-art" src={t.imageUrl} alt="" loading="lazy" decoding="async" />
        {:else}
            <span class="trk-art"></span>
        {/if}
        <span class="tt">
            <span class="t1 truncate">{t.name}</span>
            <span class="t2 truncate">{t.subline}</span>
        </span>
        <span class="al truncate">{t.album}</span>
        <span class="du">{clockText(t.durationMs).main}</span>
    </button>
{/snippet}

<Shelf layout="horizon" page="music" wide compactBottom {onnavigate} {onlook}>
    {#snippet backdrop()}
        {#if playback && shown !== "browse" && shown !== "connect"}
            <div class="cover-atmos" style:--wash={wash}></div>
        {:else}
            <div
                class={[
                    "sanctuary-atmos",
                    shown === "connect" && "auth",
                    shown === "connect" && (phase === "error" || phase === "byo1" || phase === "byo2") && "calm",
                ]}
            ></div>
        {/if}
    {/snippet}

    {#snippet body()}
        <div
            class={[
                "stage",
                (shown === "connect" || (shown === "idle" && !spotify.syncing && !resume)) && "compact",
                (shown === "connect" || (shown === "idle" && resume)) && "fit",
            ]}
            {@attach syncClock}
            {@attach syncTrackWaveform}
            {@attach syncFeel}
            {@attach syncSpotify}
            {@attach syncLyrics}
        >
            {#if waitSeconds > 0}
                <div class="status-line">Spotify is busy · back in {waitSeconds}s</div>
            {/if}

            {#if shown === "idle" && spotify.syncing}
                <div role="status" aria-label="Loading Spotify">
                    <div class="hero-band">
                        <div class="hero-main">
                            <div class="art-halo">
                                <div class="art placeholder" aria-hidden="true"></div>
                            </div>
                            <div class="meta">
                                <span class="source-tag"><Skeleton w="5em" /></span>
                                <div class="title-row"><span class="title"><Skeleton w="11em" h="0.9em" /></span></div>
                                <div class="artist-line"><Skeleton w="8em" /></div>
                            </div>
                        </div>
                    </div>
                    <div class="silk-block"><Skeleton h={4} r={999} /></div>
                </div>
            {:else if shown === "playing" && playback}
                <div class={["hero-band", stale && "stale"]}>
                    <div class="hero-main">
                        <div class="art-halo" style:--wash={wash}>
                            {#if coverUrl}
                                <img
                                    class="art"
                                    src={coverUrl}
                                    alt=""
                                    width="86"
                                    height="86"
                                    decoding="async"
                                    style:view-transition-name={vt("music-art")}
                                />
                            {:else}
                                <div
                                    class="art placeholder"
                                    aria-hidden="true"
                                    style:view-transition-name={vt("music-art")}
                                >
                                    <Icon name="music" size={28} />
                                </div>
                            {/if}
                        </div>
                        <div class="meta">
                            <span class="source-tag">
                                <Icon name={playback.isSpotify ? "spotify" : "music"} size={16} />
                                <span>{playback.sourceLabel || "Windows Media"}</span>
                            </span>
                            <div class="title-row">
                                <span class="title" style:view-transition-name={vt("music-title")}
                                    ><Marquee text={playback.title} /></span
                                >
                                {#if rich && playback.trackUri}
                                    <Button
                                        variant="ghost"
                                        size={28}
                                        aria-label={playback.liked ? "Remove from Liked Songs" : "Save to Liked Songs"}
                                        aria-pressed={playback.liked}
                                        onclick={() => void spotify.toggleSaved()}
                                    >
                                        <Icon name={playback.liked ? "heartFill" : "heart"} size={17} />
                                    </Button>
                                {/if}
                            </div>
                            {#if playback.artist || playback.album}
                                <div class="artist-line truncate" style:view-transition-name={vt("music-artist")}>
                                    {playback.artist}{#if playback.artist && playback.album}<span
                                            class="sep"
                                            aria-hidden="true">·</span
                                        >{/if}{#if playback.album}<span class="album">{playback.album}</span>{/if}
                                </div>
                            {/if}
                        </div>
                    </div>
                    {#if nextUp}
                        <button
                            type="button"
                            class="row upnext"
                            aria-label="Play {nextUp.name}"
                            onclick={() => void spotify.playQueued(0, nextUp.uri)}
                        >
                            <span class="upnext-head"
                                ><span>Up next</span><span>{clockText(nextUp.durationMs).main}</span></span
                            >
                            <span class="upnext-body">
                                <span class="upnext-art">
                                    {#if nextUp.imageUrl}<img
                                            class="mini-art"
                                            src={nextUp.imageUrl}
                                            alt=""
                                            decoding="async"
                                        />{:else}<span class="mini-art"></span>{/if}
                                    <span class="upnext-play" aria-hidden="true"><Icon name="play" size={14} /></span>
                                </span>
                                <span class="min-w-0">
                                    <span class="mini-name block truncate">{nextUp.name}</span>
                                    <span class="mini-sub block truncate">{nextUp.subline}</span>
                                </span>
                            </span>
                        </button>
                    {/if}
                </div>

                <div class="silk-block" style:view-transition-name={vt("music-wave")}>
                    <SilkWave
                        peaks={waveform.peaks}
                        observed={waveform.observed}
                        trackKey={waveform.loadedHash}
                        playing={playback.playing}
                        frac={timing.frac}
                        {durationMs}
                        canSeek={playback.canSeek}
                        {wash}
                        onseek={seek}
                    />
                    <div
                        class={["silk-times", durationMs <= 0 && "no-duration"]}
                        aria-hidden={durationMs <= 0 || undefined}
                    >
                        <span>{timing.elapsed}</span>
                        <span>{timing.remaining}</span>
                    </div>
                </div>

                <div class="transport-row">
                    {#if rich}
                        <Button
                            variant="ghost"
                            size={34}
                            aria-label="Shuffle"
                            aria-pressed={playback.shuffle}
                            onclick={() => void spotify.transport({ type: "shuffle", on: !playback.shuffle })}
                        >
                            <Icon name="shuffle" size={17} />
                        </Button>
                    {/if}
                    <Button
                        variant="ghost"
                        size={44}
                        aria-label="Previous"
                        style={morphing ? "view-transition-name: music-prev" : undefined}
                        onclick={() => control("previous")}
                    >
                        <Icon name="prev" size={23} />
                    </Button>
                    <span class="vt-play" style:view-transition-name={vt("music-play")}>
                        <Button
                            variant="lit"
                            size={46}
                            aria-label={playback.playing ? "Pause" : "Play"}
                            onclick={() => control("toggle")}
                        >
                            <Icon name={playback.playing ? "pause" : "play"} size={22} />
                        </Button>
                    </span>
                    <Button
                        variant="ghost"
                        size={44}
                        aria-label="Next"
                        style={morphing ? "view-transition-name: music-next" : undefined}
                        onclick={() => control("next")}
                    >
                        <Icon name="next" size={23} />
                    </Button>
                    {#if rich}
                        <Button
                            variant="ghost"
                            size={34}
                            aria-label="Repeat {playback.repeat}"
                            aria-pressed={playback.repeat !== "off"}
                            onclick={() =>
                                void spotify.transport({
                                    type: "repeat",
                                    mode:
                                        playback.repeat === "off"
                                            ? "context"
                                            : playback.repeat === "context"
                                              ? "track"
                                              : "off",
                                })}
                        >
                            <Icon name="repeat" size={17} />
                        </Button>
                    {/if}
                </div>
            {:else if shown === "lyrics" && playback}
                <div class="mini-bar">
                    <div class="mini-track">
                        {#if coverUrl}
                            <img
                                class="art"
                                src={coverUrl}
                                alt=""
                                width="36"
                                height="36"
                                decoding="async"
                                style:view-transition-name={vt("music-art")}
                            />
                        {:else}
                            <div
                                class="art placeholder"
                                aria-hidden="true"
                                style:view-transition-name={vt("music-art")}
                            >
                                <Icon name="music" size={16} />
                            </div>
                        {/if}
                        <div class="min-w-0">
                            <span class="mini-title" style:view-transition-name={vt("music-title")}
                                ><Marquee text={playback.title} /></span
                            >
                            <div class="mini-artist truncate" style:view-transition-name={vt("music-artist")}>
                                {playback.artist}
                            </div>
                        </div>
                    </div>
                    <div class="mini-scrub" style:view-transition-name={vt("music-wave")}>
                        {#if durationMs > 0}<span>{timing.elapsed}</span>{/if}
                        <SilkWave
                            mini
                            peaks={waveform.peaks}
                            observed={waveform.observed}
                            trackKey={waveform.loadedHash}
                            playing={playback.playing}
                            frac={timing.frac}
                            {durationMs}
                            canSeek={playback.canSeek}
                            {wash}
                            onseek={seek}
                        />
                        {#if durationMs > 0}<span>{timing.remaining}</span>{/if}
                    </div>
                    <div class="mini-ctl">
                        <Button
                            variant="ghost"
                            size={44}
                            aria-label="Previous"
                            style={morphing ? "view-transition-name: music-prev" : undefined}
                            onclick={() => control("previous")}
                        >
                            <Icon name="prev" size={18} />
                        </Button>
                        <span class="vt-play" style:view-transition-name={vt("music-play")}>
                            <Button
                                variant="lit"
                                size={34}
                                aria-label={playback.playing ? "Pause" : "Play"}
                                onclick={() => control("toggle")}
                            >
                                <Icon name={playback.playing ? "pause" : "play"} size={16} />
                            </Button>
                        </span>
                        <Button
                            variant="ghost"
                            size={44}
                            aria-label="Next"
                            style={morphing ? "view-transition-name: music-next" : undefined}
                            onclick={() => control("next")}
                        >
                            <Icon name="next" size={18} />
                        </Button>
                    </div>
                </div>

                {#if settings.lyrics === "ask"}
                    <div class="quiet">
                        <span>Find synced lyrics? Wisp sends the song title and artist to LRCLIB and NetEase</span>
                        <span class="quiet-actions">
                            <Button variant="lit" size="chip" onclick={() => morph(() => (settings.lyrics = "on"))}
                                >Turn on</Button
                            >
                            <Button size="chip" onclick={() => morph(() => (settings.lyrics = "off"))}>Not now</Button>
                        </span>
                    </div>
                {:else if settings.lyrics === "off"}
                    <div class="quiet">
                        <span class="muted">Synced lyrics are off</span>
                        <Button size="chip" onclick={() => morph(() => (settings.lyrics = "on"))}>Turn on</Button>
                    </div>
                {:else if lyrics.loading}
                    <div class="lyric-stream" role="status" aria-label="Loading lyrics">
                        {#each ["62%", "78%", "54%", "70%", "46%"] as w, i (i)}
                            <div class={["lyric", i === 2 ? "now" : i < 2 ? "past" : "next"]}><Skeleton {w} /></div>
                        {/each}
                    </div>
                {:else if lyrics.kind === "synced" && lyrics.lines.length > 0}
                    <div class="lyric-stream" aria-live="off" style:view-transition-name={vt("music-lyrics")}>
                        <div class="lyric-track" {@attach follow(activeLine)}>
                            {#each lyrics.lines as line, i (i)}
                                <button
                                    type="button"
                                    class={["lyric", i < activeLine ? "past" : i === activeLine ? "now" : "next"]}
                                    tabindex={Math.abs(i - activeLine) <= 2 ? 0 : -1}
                                    onclick={() => seek(line.timeMs)}>{line.text}</button
                                >
                            {/each}
                        </div>
                    </div>
                {:else if lyrics.kind === "plain"}
                    <div class="lyric-stream plain">
                        <span class="muted">Unsynced lyrics</span>
                        {#each lyrics.plain as line, i (i)}
                            <div>{line || " "}</div>
                        {/each}
                    </div>
                {:else if lyrics.kind === "instrumental"}
                    <div class="quiet">Instrumental</div>
                {:else}
                    <div class="quiet muted">
                        {lyrics.kind === "offline" ? "Offline · lyrics unavailable" : "No lyrics found"}
                    </div>
                {/if}
            {:else if shown === "browse" && opened}
                {@const list = spotify.list}
                <div class="pl-band">
                    <Button size={30} aria-label="Back to playlists" onclick={closeList}>
                        <Icon name="arrowLeft" size={15} />
                    </Button>
                    <span class="pl-cover" style:view-transition-name={vt("pl-cover")}>
                        {#if opened.imageUrl}
                            <img src={opened.imageUrl} alt="" decoding="async" />
                        {:else}
                            <Icon name="heartFill" size={18} />
                        {/if}
                    </span>
                    <div class="pl-who">
                        <div class="pl-name truncate" style:view-transition-name={vt("pl-name")}>{opened.name}</div>
                        <div class="pl-meta truncate">{opened.subline}</div>
                    </div>
                    <div class="flex w-50 flex-none">
                        <Search
                            placeholder="Search playlist…"
                            label="Search {opened.name}"
                            bind:value={listQuery}
                            onfocus={() => holdFocus(true)}
                            onblur={() => holdFocus(false)}
                            onkeydown={(e) => {
                                if (e.key !== "Escape") return;
                                e.stopPropagation();
                                if (listQuery) listQuery = "";
                                else closeList();
                            }}
                        >
                            {#snippet trailing()}
                                {#if listQuery}<span class="pl-count">{listRows.length}</span>{/if}
                            {/snippet}
                        </Search>
                    </div>
                    <Button
                        size={30}
                        aria-label="Shuffle {opened.name}"
                        onclick={() => opened && void spotify.shuffle(opened.uri)}
                    >
                        <Icon name="shuffle" size={15} />
                    </Button>
                    <Button
                        variant="lit"
                        size={34}
                        aria-label="Play {opened.name}"
                        onclick={() => opened && void spotify.play(opened.uri)}
                    >
                        <Icon name="play" size={16} />
                    </Button>
                </div>
                <div class="pl-head" aria-hidden="true">
                    <span class="ix">#</span><span class="tt">Title</span><span class="al">Album</span><span class="du"
                        >Time</span
                    >
                </div>
                <div class="pl-wrap">
                    <div
                        class={["pl-rows", stale && "stale"]}
                        role="group"
                        aria-label="{opened.name} tracks"
                        onpointerleave={rowHover.leave}
                        onscroll={rail.onScroll}
                        {@attach rail.attach}
                    >
                        <Plate hover={rowHover} />
                        {#each listRows as { t, n } (n)}
                            {@render trackRow(
                                t,
                                n,
                                t.uri === playback?.trackUri,
                                () => opened && void spotify.playAt(opened.uri, t.uri),
                            )}
                        {:else}
                            {#if !list || list.loading}
                                {#each { length: 8 } as _, i (i)}
                                    <div class="trk" role="status" aria-label="Loading tracks">
                                        <span class="ix"><Skeleton w="2ch" /></span>
                                        <span class="trk-art"><Skeleton w={32} h={32} r={8} /></span>
                                        <span class="tt">
                                            <span class="t1"><Skeleton w="70%" /></span>
                                            <span class="t2"><Skeleton w="45%" /></span>
                                        </span>
                                        <span class="al"><Skeleton w="60%" /></span>
                                        <span class="du"><Skeleton w="4ch" /></span>
                                    </div>
                                {/each}
                            {:else}
                                <div class="quiet">
                                    <span class="muted">
                                        {#if list.failed}
                                            Spotify only shares tracks for playlists you own or follow as a collaborator
                                        {:else if listQuery}
                                            No tracks match "{listQuery}"
                                        {:else}
                                            This playlist is empty
                                        {/if}
                                    </span>
                                </div>
                            {/if}
                        {/each}
                    </div>
                    {@render railBar()}
                </div>
            {:else if shown === "browse"}
                <div class="browse-top">
                    <Segmented
                        size="sm"
                        label="Spotify shelves"
                        items={SHELVES}
                        value={filter}
                        onchange={(id) =>
                            morph(() => {
                                filter = id;
                                searchText = "";
                                spotify.query("");
                            })}
                    />
                    {#if filter === "playlists" && !spotify.results}
                        <span class="sort-wrap">
                            <Button
                                size="chip"
                                selected={sortOpen}
                                aria-haspopup="menu"
                                aria-expanded={sortOpen}
                                aria-label="Sort: {sortNow.label}"
                                onclick={() => (sortOpen = !sortOpen)}
                            >
                                {sortNow.label}
                                <Icon name="down" size={12} />
                            </Button>
                            {#if sortOpen}
                                <Menu
                                    below
                                    align="end"
                                    items={SORTS}
                                    current={spotify.sort}
                                    onpick={(id) => {
                                        spotify.sort = id as PlaylistSort;
                                        sortOpen = false;
                                    }}
                                    onclose={() => (sortOpen = false)}
                                />
                            {/if}
                        </span>
                    {/if}
                    <div class="browse-search">
                        <Search
                            placeholder="Search Spotify…"
                            label="Search Spotify"
                            bind:value={searchText}
                            oninput={() => spotify.query(searchText)}
                            onfocus={() => holdFocus(true)}
                            onblur={() => holdFocus(false)}
                            onkeydown={(e) => {
                                if (e.key !== "Escape") return;
                                e.stopPropagation();
                                if (searchText) {
                                    searchText = "";
                                    spotify.query("");
                                } else e.currentTarget.blur();
                            }}
                        />
                    </div>
                </div>
                {#if filter === "queue" && !spotify.results}
                    <div class="pl-wrap">
                        <div
                            class={["pl-rows", stale && "stale"]}
                            role="group"
                            aria-label="Up next"
                            onpointerleave={rowHover.leave}
                            onscroll={rail.onScroll}
                            {@attach rail.attach}
                        >
                            <Plate hover={rowHover} />
                            {#each cards as t, i (i)}
                                {@render trackRow(
                                    t,
                                    i + 1,
                                    t.uri === playback?.trackUri,
                                    () => void spotify.playQueued(i, t.uri),
                                )}
                            {:else}
                                <div class="quiet"><span class="muted">Nothing queued</span></div>
                            {/each}
                        </div>
                        {@render railBar()}
                    </div>
                {:else}
                    <div
                        class={["cards", stale && "stale"]}
                        role="list"
                        aria-label="Spotify shelf"
                        onpointerleave={cardHover.leave}
                    >
                        <Plate hover={cardHover} />
                        {#if loadingCards}
                            {#each { length: 8 } as _, i (i)}
                                <div class="card" role="listitem" aria-label="Loading Spotify">
                                    <div class="card-hit">
                                        <span class="art-box">
                                            <span class="art-frame"><Skeleton w="100%" h="100%" r={10} /></span>
                                        </span>
                                        <span class="min-w-0">
                                            <span class="card-name block"><Skeleton w="80%" /></span>
                                            <span class="card-sub block"><Skeleton w="55%" /></span>
                                        </span>
                                    </div>
                                </div>
                            {/each}
                        {/if}
                        {#each cards as card (card.uri)}
                            {@const active = card.uri === playback?.trackUri || card.uri === spotify.player?.contextUri}
                            {@const openable = opensList(card.uri)}
                            <div class={["card", active && "active"]} role="listitem" onpointerenter={cardHover.enter}>
                                <button
                                    type="button"
                                    class="card-hit"
                                    aria-label="{openable ? 'Open' : 'Play'} {card.name}"
                                    onclick={() => (openable ? openCard(card) : void spotify.play(card.uri))}
                                >
                                    {@render art(card, card.uri === morphUri)}
                                    <span class="min-w-0">
                                        <span
                                            class="card-name block truncate"
                                            style:view-transition-name={card.uri === morphUri ? vt("pl-name") : null}
                                            >{card.name}</span
                                        >
                                        <span class="card-sub block truncate">{card.subline}</span>
                                    </span>
                                </button>
                                {#if active}
                                    <Button
                                        variant="lit"
                                        size={30}
                                        class="fab live"
                                        tabindex={-1}
                                        inert
                                        aria-hidden="true"
                                    >
                                        <Icon name="wave" size={13} />
                                    </Button>
                                {:else}
                                    <Button
                                        variant="lit"
                                        size={30}
                                        class="fab"
                                        aria-label="Play {card.name}"
                                        onclick={() => void spotify.play(card.uri)}
                                    >
                                        <Icon name="play" size={14} />
                                    </Button>
                                {/if}
                            </div>
                        {:else}
                            {#if !loadingCards}
                                <div class="quiet" role="listitem" style:grid-column="1 / -1">
                                    <span class="muted"
                                        >{filter === "queue" ? "Nothing queued" : "Nothing here yet"}</span
                                    >
                                </div>
                            {/if}
                        {/each}
                    </div>
                {/if}
            {:else if shown === "connect"}
                <div class="connect">
                    <ConnectCrest
                        tone={phase === "ready" || phase === "waiting" || phase === "connected" ? phase : "muted"}
                        badge={phase === "connected"}
                    >
                        {#if phase === "connected"}
                            {#if spotify.status?.avatarUrl}
                                <img src={spotify.status.avatarUrl} alt="" />
                            {:else}
                                <span class="monogram">{(spotify.status?.accountName || "S").slice(0, 1)}</span>
                            {/if}
                        {:else if phase === "byo1" || phase === "byo2"}
                            <Icon name="key" size={22} />
                        {:else if phase === "error"}
                            <Icon name="alert" size={22} />
                        {:else}
                            <Icon name="spotify" size={24} />
                        {/if}
                    </ConnectCrest>
                    <div class="connect-copy">
                        {#if phase === "byo1" || phase === "byo2"}
                            <span class="step-dots" role="img" aria-label="Step {phase === 'byo1' ? 1 : 2} of 2">
                                <i class:on={phase === "byo1"}></i><i class:on={phase === "byo2"}></i>
                            </span>
                        {/if}
                        <div class="connect-title">
                            {#if phase === "ready"}
                                Spotify
                            {:else if phase === "waiting"}
                                Waiting for Spotify
                            {:else if phase === "connected"}
                                Spotify <span class="accent-word">connected</span>
                            {:else if phase === "byo1"}
                                Create a Spotify app
                            {:else if phase === "byo2"}
                                Paste your Client ID
                            {:else}
                                Couldn't connect
                            {/if}
                        </div>
                        <div class="connect-sub">
                            {#if phase === "ready"}
                                Playlists, Up next and Liked Songs in Wisp · Needs Spotify Premium
                            {:else if phase === "waiting"}
                                Finish sign-in in your browser
                            {:else if phase === "connected"}
                                Signed in as {spotify.status?.accountName}
                            {:else if phase === "byo1"}
                                Add this Redirect URI at <button
                                    type="button"
                                    class="link"
                                    onclick={() => spotify.openDashboard()}>developer.spotify.com</button
                                >
                            {:else if phase === "byo2"}
                                Found in your app's Settings on Spotify
                            {:else}
                                {failure}
                            {/if}
                        </div>
                    </div>
                    <div class={["connect-footer", (phase === "byo1" || phase === "byo2") && "tight"]}>
                        {#if phase === "ready"}
                            <Button variant="lit" size="lg" class="cta" onclick={() => void connect()}>
                                <Icon name="spotify" size={18} />
                                Connect Spotify
                            </Button>
                            <button type="button" class="link" onclick={() => toStep("byo1")}
                                >Use personal Client ID</button
                            >
                        {:else if phase === "waiting"}
                            <span class="connect-row">
                                <Button size="md" onclick={() => spotify.reopen()}>
                                    <Icon name="external" size={14} /> Reopen browser
                                </Button>
                                <button type="button" class="text-btn" onclick={() => spotify.cancel()}>Cancel</button>
                            </span>
                        {:else if phase === "connected"}
                            <Button variant="lit" size="md" onclick={() => (confirmed = false)}>
                                <Icon name="library" size={15} /> Open Browse <Icon name="arrowRight" size={14} />
                            </Button>
                        {:else if phase === "byo1"}
                            <Button size="chip" onclick={copyRedirect}>
                                <Icon name="copy" size={12} />
                                <span class="mono">{REDIRECT}</span>
                                <span class="tag">{copied ? "Copied" : "Copy"}</span>
                            </Button>
                            <span class="connect-row">
                                <Button size="md" onclick={() => toStep("ready")}>
                                    <Icon name="arrowLeft" size={14} /> Back
                                </Button>
                                <Button variant="lit" size="md" onclick={() => toStep("byo2")}>
                                    Next <Icon name="arrowRight" size={14} />
                                </Button>
                            </span>
                        {:else if phase === "byo2"}
                            <label class="id-input">
                                <input
                                    class="mono"
                                    placeholder="32-character Client ID"
                                    aria-label="Spotify Client ID"
                                    spellcheck="false"
                                    autocomplete="off"
                                    bind:value={clientId}
                                    onfocus={() => holdFocus(true)}
                                    onblur={() => holdFocus(false)}
                                />
                                <span class={["count", validId && "ok"]}>
                                    {validId ? "32 hex" : `${clientId.trim().length}/32`}
                                </span>
                            </label>
                            <span class="connect-row">
                                <Button size="md" onclick={() => toStep("byo1")}>
                                    <Icon name="arrowLeft" size={14} /> Back
                                </Button>
                                <Button
                                    variant="lit"
                                    size="md"
                                    disabled={!validId}
                                    onclick={() => void connect(clientId.trim())}
                                >
                                    Done <Icon name="check" size={14} />
                                </Button>
                            </span>
                        {:else}
                            <span class="connect-row">
                                <Button variant="lit" size="md" onclick={() => void connect(lastCustom)}>
                                    Try again <Icon name="arrowRight" size={14} />
                                </Button>
                                <Button size="md" onclick={() => toStep("byo1")}>
                                    <Icon name="key" size={14} /> Personal Client ID
                                </Button>
                            </span>
                        {/if}
                    </div>
                </div>
            {:else}
                <div class="sanctuary">
                    <div class="sanctuary-head">
                        <div class="medallion-wrap" aria-hidden="true">
                            <SlumberHorizon />
                            <div class="hearth-medallion">
                                <Icon name="music" size={21} />
                            </div>
                        </div>
                        <div class="sanctuary-title">Quiet on the desk</div>
                        <div class="sanctuary-sub">
                            {linked
                                ? "Start playing anywhere, or pick up a playlist"
                                : "Play music in any app to see it here, or connect Spotify below"}
                        </div>
                    </div>
                    {#if linked && spotify.quickResume.length > 0}
                        <div
                            class="resume"
                            role="group"
                            aria-label="Pick up where you left off"
                            onpointerleave={resumeHover.leave}
                        >
                            <Plate hover={resumeHover} />
                            {#each spotify.quickResume as card (card.uri)}
                                <button
                                    type="button"
                                    class="card"
                                    aria-label="Play {card.name}"
                                    onpointerenter={resumeHover.enter}
                                    onclick={() => void spotify.play(card.uri)}
                                >
                                    {@render art(card)}
                                    <span class="text">
                                        <span class="card-name block truncate">{card.name}</span>
                                        <span class="card-sub block truncate">{card.subline}</span>
                                    </span>
                                </button>
                            {/each}
                        </div>
                    {/if}
                </div>
            {/if}
        </div>
    {/snippet}

    {#snippet bottom()}
        <MusicDock {view} {linked} onview={go} />
    {/snippet}
</Shelf>

<style>
    .cover-atmos {
        --music-wash-op: 16%;
        position: absolute;
        inset: 0;
        z-index: -1;
        pointer-events: none;
        border-radius: inherit;
        background:
            radial-gradient(
                62% 72% at 36% 46%,
                color-mix(in oklab, var(--wash, var(--cover-wash)) var(--music-wash-op), transparent),
                transparent 72%
            ),
            radial-gradient(48% 55% at 64% 88%, color-mix(in oklab, var(--accent) 7%, transparent), transparent 75%);
        mask-image: linear-gradient(to bottom, transparent 46px, black 130px);
    }

    .sanctuary-atmos {
        position: absolute;
        inset: 0;
        z-index: -1;
        pointer-events: none;
        border-radius: inherit;
        background: radial-gradient(
            40% 56% at 50% 42%,
            color-mix(in oklab, var(--accent) 6.5%, transparent),
            transparent 72%
        );
        mask-image: linear-gradient(to bottom, transparent 44px, black 112px);
    }

    .stage {
        position: relative;
        width: 100%;
        max-width: 688px;
        height: 268px;
        margin: 8px auto 0;
        display: flex;
        flex-direction: column;
        justify-content: flex-start;
    }

    .stage.compact {
        height: 152px;
        margin-top: 4px;
    }

    .stage.fit {
        height: auto;
        min-height: 152px;
        margin-top: 6px;
    }

    .hero-band {
        width: 100%;
        max-width: 632px;
        margin: 6px auto 0;
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 20px;
    }

    .hero-main {
        flex: 1;
        min-width: 0;
        display: flex;
        align-items: center;
        gap: 20px;
    }

    .art-halo {
        position: relative;
        flex: none;
    }

    .art-halo::before {
        content: "";
        position: absolute;
        inset: -16px;
        z-index: -1;
        border-radius: 30px;
        background: radial-gradient(
            circle closest-side,
            color-mix(in oklab, var(--wash, var(--cover-wash)) 32%, transparent),
            transparent 76%
        );
    }

    .art {
        display: block;
        width: 86px;
        height: 86px;
        flex: none;
        border-radius: 18px;
        corner-shape: superellipse(1.3);
        object-fit: cover;
        background: var(--cover-art);
        box-shadow:
            inset 0 0 0 1px color-mix(in oklab, white 16%, transparent),
            0 14px 30px -12px rgb(0 0 0 / 0.58);
    }

    .art.placeholder {
        display: grid;
        place-items: center;
        color: var(--ink-soft);
    }

    .meta {
        flex: 1;
        min-width: 0;
        display: flex;
        flex-direction: column;
        gap: 4px;
    }

    .source-tag {
        display: inline-flex;
        align-items: center;
        gap: 6px;
        font: 500 12.5px/1 var(--font-sans);
        letter-spacing: 0.01em;
        color: var(--ink-soft);
    }

    .title-row {
        display: flex;
        align-items: center;
        gap: 8px;
        min-width: 0;
    }

    .title {
        display: block;
        min-width: 0;
        font: 500 24.5px/1.12 var(--font-display);
        letter-spacing: -0.02em;
        color: var(--ink);
    }

    .artist-line {
        margin-top: 4px;
        font: 400 13.5px/1.25 var(--font-sans);
        color: var(--ink-soft);
    }

    .artist-line .sep {
        color: var(--ink-muted);
        margin: 0 6px;
    }

    .artist-line .album {
        color: var(--ink-muted);
    }

    .silk-block {
        width: 100%;
        max-width: 632px;
        margin: 24px auto 0;
        display: flex;
        flex-direction: column;
        gap: 6px;
    }

    .silk-times {
        display: flex;
        justify-content: space-between;
        font: 500 12px/1 var(--font-sans);
        color: var(--ink-soft);
        font-variant-numeric: tabular-nums;
    }

    .silk-times.no-duration {
        visibility: hidden;
    }

    .transport-row {
        display: flex;
        align-items: center;
        justify-content: center;
        gap: 32px;
        margin-top: 8px;
    }

    .sanctuary {
        position: relative;
        flex: 1;
        display: flex;
        flex-direction: column;
        align-items: center;
        justify-content: center;
        text-align: center;
    }

    .sanctuary-head {
        position: relative;
        z-index: 1;
        display: flex;
        flex-direction: column;
        align-items: center;
        gap: 4px;
    }

    .medallion-wrap {
        position: relative;
        display: grid;
        place-items: center;
        width: 46px;
        height: 46px;
        margin-bottom: 8px;
    }

    .hearth-medallion {
        position: relative;
        z-index: 1;
        width: 46px;
        height: 46px;
        border-radius: 999px;
        display: grid;
        place-items: center;
        color: var(--accent);
        background: radial-gradient(
            circle at 50% 30%,
            color-mix(in oklab, var(--accent) 16%, transparent),
            color-mix(in oklab, var(--ink) 5%, transparent) 72%
        );
        box-shadow:
            inset 0 1px 0 color-mix(in oklab, white 18%, transparent),
            inset 0 0 0 1px color-mix(in oklab, var(--accent) 22%, var(--glass-edge)),
            0 0 22px -6px color-mix(in oklab, var(--accent) 26%, transparent);
    }

    .hearth-medallion::before {
        content: "";
        position: absolute;
        inset: -9px;
        border-radius: 999px;
        border: 1px solid color-mix(in oklab, var(--accent) 15%, transparent);
        mask-image: radial-gradient(circle, black 55%, transparent 100%);
    }

    .sanctuary-title {
        font: 500 20.5px/1.15 var(--font-display);
        letter-spacing: -0.015em;
        color: var(--ink);
    }

    .sanctuary-sub {
        font: 400 12.5px/1.3 var(--font-sans);
        color: var(--ink-muted);
    }

    .upnext {
        flex: 0 1 auto;
        width: fit-content;
        min-width: 0;
        max-width: 260px;
        display: flex;
        flex-direction: column;
        gap: 8px;
        padding: 8px 12px;
        border-radius: 17px;
        corner-shape: superellipse(1.3);
        text-align: left;
        cursor: pointer;
        background: color-mix(in oklab, var(--ink) 4%, transparent);
        box-shadow: inset 0 1px 0 color-mix(in oklab, white 9%, transparent);
    }

    @media (hover: hover) {
        .upnext:hover {
            background: color-mix(in oklab, var(--ink) 8%, transparent);
        }
    }

    .upnext-head {
        display: flex;
        justify-content: space-between;
        gap: 12px;
        font: 500 11px/1 var(--font-sans);
        color: var(--ink-muted);
        font-variant-numeric: tabular-nums;
    }

    .upnext-body {
        display: flex;
        align-items: center;
        gap: 8px;
        min-width: 0;
    }

    .upnext-art {
        position: relative;
        flex: none;
        display: grid;
    }

    .upnext-play {
        position: absolute;
        inset: 0;
        display: grid;
        place-items: center;
        border-radius: 8.5px;
        corner-shape: superellipse(1.3);
        color: white;
        background: color-mix(in oklab, black 45%, transparent);
        opacity: 0;
        transition: opacity 140ms var(--ease-fold);
    }

    .upnext:focus-visible .upnext-play {
        opacity: 1;
    }

    @media (hover: hover) {
        .upnext:hover .upnext-play {
            opacity: 1;
        }
    }

    @media (prefers-reduced-motion: reduce) {
        .upnext-play {
            transition-duration: 1ms;
        }
    }

    :global(:root[data-calm="true"]) .upnext-play {
        transition-duration: 1ms;
    }

    .mini-art {
        flex: none;
        width: 32px;
        height: 32px;
        border-radius: 8.5px;
        corner-shape: superellipse(1.3);
        object-fit: cover;
        background: var(--cover-art);
    }

    .mini-name {
        font: 500 12.5px/1.2 var(--font-display);
        color: var(--ink);
    }

    .mini-sub {
        font: 400 11px/1.2 var(--font-sans);
        color: var(--ink-soft);
    }

    .mini-bar {
        display: flex;
        align-items: center;
        gap: 16px;
        padding: 4px 12px 0;
    }

    .mini-track {
        flex: none;
        width: 178px;
        display: flex;
        align-items: center;
        gap: 10px;
        min-width: 0;
    }

    .mini-track .art {
        width: 36px;
        height: 36px;
        border-radius: 9px;
    }

    .mini-title {
        display: block;
        font: 500 14px/1.2 var(--font-display);
        color: var(--ink);
    }

    .mini-artist {
        margin-top: 2px;
        font: 400 11.5px/1.2 var(--font-sans);
        color: var(--ink-soft);
    }

    .mini-scrub {
        flex: 1;
        display: flex;
        align-items: center;
        justify-content: center;
        gap: 8px;
        font: 500 11px/1 var(--font-sans);
        color: var(--ink-muted);
        font-variant-numeric: tabular-nums;
    }

    .mini-ctl {
        flex: none;
        display: flex;
        align-items: center;
        gap: 8px;
    }

    .lyric-stream {
        position: relative;
        flex: 1;
        width: 100%;
        max-width: 540px;
        margin: 0 auto;
        overflow: hidden;
        mask-image: linear-gradient(to bottom, transparent, black 24%, black 76%, transparent);
    }

    .lyric-stream.plain {
        display: flex;
        flex-direction: column;
        align-items: center;
        justify-content: flex-start;
        overflow-y: auto;
        scrollbar-width: none;
        gap: 8px;
        text-align: center;
        font: 400 14.5px/1.4 var(--font-sans);
        color: var(--ink-soft);
        mask-image: linear-gradient(to bottom, black calc(100% - 28px), transparent);
    }

    .lyric-track {
        position: absolute;
        top: 0;
        inset-inline: 0;
        display: flex;
        flex-direction: column;
        align-items: center;
        gap: 6px;
    }

    .lyric-track:global([data-glide]) {
        transition: translate 680ms var(--ease-lyric);
    }

    /* Every line is set at the sung size and scaled down, so a line grows into place instead of reflowing its neighbours. */
    .lyric {
        min-height: 20px;
        font: 500 22px/1.22 var(--font-display);
        letter-spacing: -0.015em;
        text-align: center;
        color: var(--ink-soft);
        opacity: 0.8;
        scale: 0.66;
        cursor: pointer;
        transition:
            scale 680ms var(--ease-lyric),
            color 320ms var(--ease-fold),
            opacity 320ms ease-out,
            text-shadow 320ms var(--ease-fold);
    }

    .lyric.past {
        color: var(--ink-muted);
        opacity: 0.68;
    }

    .lyric.now {
        color: var(--ink);
        opacity: 1;
        scale: 1;
        text-shadow: 0 0 24px color-mix(in oklab, var(--accent) 26%, transparent);
    }

    @media (hover: hover) and (pointer: fine) {
        .lyric:not(.now):hover {
            color: var(--ink);
            opacity: 1;
        }
    }

    .quiet {
        margin: auto;
        text-align: center;
        font: 400 13.5px/1.4 var(--font-sans);
        color: var(--ink-soft);
        display: flex;
        flex-direction: column;
        align-items: center;
        gap: 12px;
    }

    .quiet .muted {
        color: var(--ink-muted);
    }

    .quiet-actions {
        display: flex;
        gap: 8px;
    }

    .browse-top {
        display: flex;
        align-items: center;
        gap: 12px;
        width: 100%;
        max-width: 632px;
        margin: 6px auto 0;
    }

    .cards {
        --plate-radius: 20px;
        position: relative;
        flex: 1;
        min-height: 0;
        overflow-y: auto;
        scrollbar-width: none;
        padding-bottom: 12px;
        mask-image: linear-gradient(to bottom, black calc(100% - 30px), transparent);
        width: 100%;
        max-width: 632px;
        margin: 12px auto 0;
        display: grid;
        grid-template-columns: repeat(4, 1fr);
        gap: 12px;
        align-content: start;
    }

    .card {
        position: relative;
        display: flex;
        flex-direction: column;
        gap: 6px;
        padding: 10px;
        border-radius: 20px;
        corner-shape: superellipse(1.3);
        text-align: left;
        min-width: 0;
        cursor: pointer;
        background: color-mix(in oklab, var(--ink) 4%, transparent);
        box-shadow: inset 0 1px 0 color-mix(in oklab, white 9%, transparent);
        transition: scale 160ms var(--ease-fold);
    }

    .card:active {
        scale: 0.98;
    }

    .card.active {
        background: color-mix(in oklab, var(--accent) 8%, transparent);
        box-shadow: inset 0 0 0 1px color-mix(in oklab, var(--accent) 36%, transparent);
    }

    .art-box {
        position: relative;
        display: block;
    }

    .art-frame {
        display: block;
        overflow: hidden;
        border-radius: 10px;
        corner-shape: superellipse(1.3);
        background: var(--cover-art);
    }

    .card-art {
        width: 100%;
        aspect-ratio: 1;
        object-fit: cover;
        display: grid;
        place-items: center;
        color: var(--ink-soft);
        transition: scale 420ms var(--ease-fold);
    }

    @media (hover: hover) and (pointer: fine) {
        .card:hover .card-art {
            scale: 1.045;
        }
    }

    .card-name {
        font: 500 13.5px/1.2 var(--font-display);
        color: var(--ink);
    }

    .card-sub {
        font: 400 11.5px/1.2 var(--font-sans);
        color: var(--ink-soft);
        font-variant-numeric: tabular-nums;
    }

    .cards .card {
        container-type: inline-size;
        content-visibility: auto;
        contain-intrinsic-size: auto 180px;
    }

    .card-hit {
        display: flex;
        flex-direction: column;
        gap: 6px;
        min-width: 0;
        text-align: left;
        cursor: pointer;
    }

    /* Sits on the cover's bottom-right corner: 10px card padding plus the square cover (100cqw). */
    .card :global(.fab) {
        position: absolute;
        top: calc(100cqw - 27px);
        right: 17px;
        opacity: 0;
        translate: 0 6px;
        transition:
            opacity 180ms ease-out,
            translate 220ms var(--ease-fold);
    }

    .card :global(.fab.live),
    .card:focus-within :global(.fab) {
        opacity: 1;
        translate: 0 0;
    }

    @media (hover: hover) and (pointer: fine) {
        .card:hover :global(.fab) {
            opacity: 1;
            translate: 0 0;
        }
    }

    .sort-wrap {
        position: relative;
    }

    .pl-band {
        width: 100%;
        max-width: 632px;
        margin: 4px auto 0;
        display: flex;
        align-items: center;
        gap: 12px;
    }

    .pl-cover {
        flex: none;
        width: 48px;
        height: 48px;
        display: grid;
        place-items: center;
        overflow: hidden;
        border-radius: 11px;
        corner-shape: superellipse(1.3);
        color: var(--accent);
        background: var(--cover-art);
        box-shadow: 0 10px 22px -12px rgb(0 0 0 / 0.55);
    }

    .pl-cover img {
        width: 100%;
        height: 100%;
        object-fit: cover;
    }

    .pl-who {
        flex: 1;
        min-width: 0;
    }

    .pl-name {
        width: fit-content;
        max-width: 100%;
        font: 500 16px/1.15 var(--font-display);
        letter-spacing: -0.015em;
        color: var(--ink);
    }

    .pl-meta {
        margin-top: 3px;
        font: 400 11.5px/1.2 var(--font-sans);
        color: var(--ink-muted);
        font-variant-numeric: tabular-nums;
    }

    .pl-count {
        font: 400 11px/1 var(--font-sans);
        color: var(--ink-muted);
        font-variant-numeric: tabular-nums;
    }

    .pl-head,
    .trk {
        display: flex;
        align-items: center;
        gap: 12px;
        padding: 0 12px;
    }

    .pl-head {
        width: 100%;
        max-width: 632px;
        height: 22px;
        margin: 8px auto 0;
        font: 500 10.5px/1 var(--font-sans);
        letter-spacing: 0.02em;
        color: var(--ink-muted);
        border-bottom: 1px solid var(--glass-edge);
    }

    .pl-head .tt {
        padding-left: 44px;
    }

    .browse-top + .pl-wrap {
        margin-top: 12px;
    }

    .pl-wrap {
        position: relative;
        display: flex;
        flex-direction: column;
        flex: 1;
        min-height: 0;
        width: 100%;
        max-width: 632px;
        margin: 4px auto 0;
    }

    .browse-search {
        display: flex;
        flex: 1 1 0;
        min-width: 7rem;
        max-width: 14rem;
        margin-left: auto;
    }

    .scroll-rail {
        position: absolute;
        top: 4px;
        right: 0;
        bottom: 6px;
        width: 3px;
        border-radius: 999px;
        background: color-mix(in oklab, var(--ink) 6%, transparent);
        pointer-events: none;
    }

    .scroll-thumb {
        width: 100%;
        border-radius: 999px;
        background: color-mix(in oklab, var(--ink-muted) 48%, transparent);
        transition: background-color 180ms var(--ease-fold);
    }

    .scroll-thumb.active {
        background: color-mix(in oklab, var(--accent) 55%, var(--ink-muted));
    }

    .pl-rows {
        --plate-radius: 13px;
        position: relative;
        flex: 1;
        min-height: 0;
        overflow-y: auto;
        scrollbar-width: none;
        mask-image: linear-gradient(to bottom, black calc(100% - 28px), transparent);
    }

    .trk {
        position: relative;
        width: 100%;
        height: 42px;
        border-radius: 13px;
        corner-shape: superellipse(1.3);
        text-align: left;
        cursor: pointer;
        content-visibility: auto;
        contain-intrinsic-size: auto 42px;
    }

    .trk.live {
        background: color-mix(in oklab, var(--accent) 8%, transparent);
        box-shadow: inset 0 0 0 1px color-mix(in oklab, var(--accent) 22%, transparent);
    }

    .ix {
        flex: none;
        width: 18px;
        display: grid;
        place-items: center;
        font: 500 11.5px/1 var(--font-sans);
        color: var(--ink-muted);
        font-variant-numeric: tabular-nums;
    }

    .trk .cue {
        display: none;
        color: var(--ink);
    }

    @media (hover: hover) and (pointer: fine) {
        .trk:hover .num {
            display: none;
        }

        .trk:hover .cue {
            display: grid;
        }
    }

    .trk.live .ix,
    .trk.live .t1 {
        color: var(--accent);
    }

    .trk-art {
        flex: none;
        width: 32px;
        height: 32px;
        border-radius: 8px;
        corner-shape: superellipse(1.3);
        object-fit: cover;
        background: var(--cover-art);
    }

    .tt {
        flex: 1;
        min-width: 0;
        display: flex;
        flex-direction: column;
        gap: 2px;
    }

    .t1 {
        font: 500 13px/1.2 var(--font-display);
        color: var(--ink);
    }

    .t2,
    .al {
        font: 400 11.5px/1.2 var(--font-sans);
        color: var(--ink-muted);
    }

    .al {
        flex: none;
        width: 150px;
    }

    .du {
        flex: none;
        width: 34px;
        text-align: right;
        font: 400 11.5px/1 var(--font-sans);
        color: var(--ink-muted);
        font-variant-numeric: tabular-nums;
    }

    .resume {
        --plate-radius: 16px;
        position: relative;
        width: 616px;
        margin-top: 12px;
        display: grid;
        grid-template-columns: repeat(3, 1fr);
        gap: 10px;
    }

    .resume .card {
        flex-direction: row;
        align-items: center;
        gap: 8px;
        height: 52px;
        padding: 8px 12px;
        border-radius: 16px;
    }

    .resume .art-box {
        width: 36px;
        flex: none;
    }

    .resume .art-frame {
        border-radius: 8px;
    }

    .vt-play {
        display: inline-grid;
    }

    .resume .text {
        min-width: 0;
        flex: 1;
    }

    .sanctuary-atmos.auth {
        background:
            radial-gradient(50% 68% at 50% 34%, color-mix(in oklab, var(--accent) 13%, transparent), transparent 72%),
            radial-gradient(64% 50% at 50% 94%, color-mix(in oklab, var(--lunar) 9%, transparent), transparent 76%);
        mask-image: linear-gradient(to bottom, transparent 42px, black 112px);
    }

    .sanctuary-atmos.auth.calm {
        background:
            radial-gradient(50% 68% at 50% 34%, color-mix(in oklab, var(--lunar) 13%, transparent), transparent 72%),
            radial-gradient(64% 50% at 50% 94%, color-mix(in oklab, var(--accent) 6%, transparent), transparent 76%);
    }

    .connect {
        display: flex;
        flex-direction: column;
        align-items: center;
        padding: 2px 0 6px;
        text-align: center;
    }

    .connect-copy {
        margin-top: 8px;
        display: flex;
        flex-direction: column;
        align-items: center;
        gap: 4px;
    }

    .connect-title {
        font: 500 20.5px/1.15 var(--font-display);
        letter-spacing: -0.015em;
        color: var(--ink);
    }

    .accent-word {
        color: var(--accent);
    }

    .connect-sub {
        max-width: 480px;
        font: 400 13px/1.35 var(--font-sans);
        color: var(--ink-muted);
    }

    .connect-footer {
        margin-top: 16px;
        display: flex;
        flex-direction: column;
        align-items: center;
        gap: 12px;
    }

    .connect-footer.tight {
        margin-top: 12px;
        gap: 12px;
    }

    .connect-row {
        display: flex;
        align-items: center;
        gap: 8px;
    }

    .connect :global(.cta) {
        min-width: 248px;
        gap: 10px;
        padding: 0 24px;
        font-weight: 600;
        font-size: 14.5px;
    }

    .step-dots {
        display: inline-flex;
        align-items: center;
        gap: 5px;
        margin-bottom: 2px;
    }

    .step-dots i {
        display: block;
        width: 5px;
        height: 4px;
        border-radius: 999px;
        background: color-mix(in oklab, var(--ink-muted) 42%, transparent);
    }

    .step-dots i.on {
        width: 16px;
        background: var(--accent);
    }

    .monogram {
        width: 100%;
        height: 100%;
        border-radius: 999px;
        display: grid;
        place-items: center;
        font: 600 18px/1 var(--font-display);
        color: var(--accent);
        background: var(--accent-soft);
    }

    .link {
        font: 500 12px/1.2 var(--font-sans);
        color: var(--ink-muted);
        text-decoration: underline;
        text-underline-offset: 3px;
        text-decoration-color: color-mix(in oklab, var(--ink-muted) 40%, transparent);
        cursor: pointer;
    }

    .text-btn {
        height: 40px;
        padding: 0 14px;
        border-radius: 999px;
        font: 500 13px/1 var(--font-display);
        color: var(--ink-muted);
        cursor: pointer;
    }

    .mono {
        font-variant-numeric: tabular-nums;
        letter-spacing: 0.02em;
    }

    .tag {
        margin-left: 2px;
        font-family: var(--font-display);
        color: var(--accent);
    }

    .id-input {
        width: 368px;
        height: 38px;
        padding: 0 14px;
        display: inline-flex;
        align-items: center;
        gap: 10px;
        border-radius: 999px;
        background: color-mix(in oklab, var(--surface-menu) 56%, var(--item));
        box-shadow: inset 0 0 0 1px color-mix(in oklab, var(--accent) 44%, var(--glass-edge));
    }

    .id-input input {
        flex: 1;
        min-width: 0;
        font-size: 12px;
        color: var(--ink);
        background: transparent;
    }

    .id-input .count {
        flex: none;
        font: 400 11px/1 var(--font-sans);
        color: var(--ink-muted);
    }

    .id-input .count.ok {
        color: var(--accent);
    }

    .status-line {
        position: absolute;
        top: 0;
        right: calc((100% - 632px) / 2);
        font: 400 11.5px/1 var(--font-sans);
        color: var(--ink-muted);
        transition: opacity 160ms ease-out;

        @starting-style {
            opacity: 0;
        }
    }

    .stale {
        opacity: 0.75;
    }

    @media (prefers-color-scheme: light) {
        .id-input {
            background: var(--item);
        }

        .cover-atmos {
            --music-wash-op: 13%;
        }

        .sanctuary-atmos {
            background: radial-gradient(
                40% 56% at 50% 42%,
                color-mix(in oklab, var(--accent) 5%, transparent),
                transparent 72%
            );
        }

        .art-halo::before {
            background: radial-gradient(
                circle closest-side,
                color-mix(in oklab, var(--wash, var(--cover-wash)) 22%, transparent),
                transparent 76%
            );
        }

        .art {
            box-shadow:
                inset 0 0 0 1px color-mix(in oklab, white 65%, transparent),
                0 12px 24px -10px rgb(0 0 0 / 0.22);
        }

        .hearth-medallion {
            background: radial-gradient(
                circle at 50% 30%,
                color-mix(in oklab, var(--accent) 16%, transparent),
                color-mix(in oklab, white 68%, transparent) 74%
            );
            box-shadow:
                inset 0 1px 0 white,
                inset 0 0 0 1px color-mix(in oklab, var(--accent) 22%, var(--glass-edge)),
                0 10px 24px -8px color-mix(in oklab, var(--accent) 24%, transparent);
        }
    }

    .stage {
        --ease-lyric: var(--ease-fold);
    }

    :global(::view-transition-group(*)) {
        animation-duration: 520ms;
        animation-timing-function: var(--ease-unfold);
    }

    :global(::view-transition-old(*)),
    :global(::view-transition-new(*)) {
        animation-duration: 260ms;
    }

    /* Text keeps its proportions while it travels; the waveform stretches to its new size. */
    :global(::view-transition-old(music-title)),
    :global(::view-transition-new(music-title)),
    :global(::view-transition-old(pl-name)),
    :global(::view-transition-new(pl-name)),
    :global(::view-transition-old(music-artist)),
    :global(::view-transition-new(music-artist)) {
        width: auto;
        height: 100%;
    }

    :global(::view-transition-old(music-wave)),
    :global(::view-transition-new(music-wave)) {
        width: 100%;
        height: 100%;
    }

    @media (prefers-reduced-motion: reduce) {
        .card,
        .card-art,
        .card :global(.fab),
        .status-line,
        .lyric,
        .lyric-track:global([data-glide]) {
            transition-duration: 1ms;
        }

        .card:active {
            scale: 1;
        }
    }

    :global(:root[data-calm="true"]) .card,
    :global(:root[data-calm="true"]) .card-art,
    :global(:root[data-calm="true"]) .card :global(.fab),
    :global(:root[data-calm="true"]) .status-line,
    :global(:root[data-calm="true"]) .lyric,
    :global(:root[data-calm="true"]) .lyric-track:global([data-glide]) {
        transition-duration: 1ms;
    }
</style>
