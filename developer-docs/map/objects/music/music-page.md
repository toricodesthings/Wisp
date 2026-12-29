---
type: object
cluster: music
universe: live
status: verified
description: Music page (pages/Music.svelte): views, Spotify shelves and playlists, sign-in steps, lyrics
cites: [apps/desktop/src/lib/pages/Music.svelte, apps/desktop/src/lib/modules/spotify.svelte.ts, apps/desktop/src/lib/modules/spotify.ts, apps/desktop/src/lib/modules/media.svelte.ts, apps/desktop/src/lib/modules/media.ts, apps/desktop/src/lib/modules/waveform.svelte.ts, apps/desktop/src/lib/modules/lyrics.svelte.ts, apps/desktop/src/lib/modules/lyrics.ts, apps/desktop/src/lib/island/Island.svelte, apps/desktop/src/lib/island/Shelf.svelte, apps/desktop/src/lib/ui/MusicDock.svelte, apps/desktop/src/lib/ui/SlumberHorizon.svelte, apps/desktop/src/lib/ui/SilkWave.svelte]
stamp: 794b6af96fa2
---

# Music page

The full Music view: what is playing, lyrics, Spotify shelves (recent, playlists, up next), an opened playlist's track list, search, and Spotify sign-in. Product word: "Music"; code: `Music.svelte`. The file is 2345 lines; this card covers its views and effects, not every line of markup.

## Why this shape

The page is a view over three stores (media, Spotify, lyrics) and one merged `Playback`. Each side effect (clock tick, waveform follow, mascot feel, Spotify sync, lyrics load) is a Svelte attachment on the `.stage` element (`apps/desktop/src/lib/pages/Music.svelte:399-403`), so it starts and stops with its inputs.

## Shape

- Inputs: `media.session` and `spotify.player` merged by `mergePlaybackSource` (`apps/desktop/src/lib/pages/Music.svelte:73-74`); `linked` is `spotify.connected` (`:75`); `rich` means a Spotify session on a linked account (`:77`). The playhead uses `currentPosition` and `trackTiming` from `apps/desktop/src/lib/modules/media.ts` (`:8`, `:91-103`).
- Views: `view` state `:63` (`MusicView`); `shown` derives `idle`, `connect`, `browse`, `playing` or `lyrics` `:78-90`. Filter state `filter` (`recent`, `playlists`, `queue`) `:49`, `:64`.
- Empty state (`shown` idle, `:1121-1163`): skeleton while `spotify.syncing` (`:409-424`); otherwise the "Quiet on the desk" panel with `SlumberHorizon` (`:1125`) and, when linked, a quick-resume row of `spotify.quickResume` (`:1137-1161`).
- Playing (`:425-590`): hero band with cover art, a marquee title (`:456`), artist and album (`:470-475`), the next queued item when `rich` (`:480`), the `SilkWave` seek bar (`:510`), and transport buttons. Shuffle and repeat appear only when `rich` (`:531`, `:570`).
- Lyrics (`:591-717`): a mini bar, then synced lines centred on the sung line (`activeLine` from `activeLineIndex` at `:107`), plain text, or an instrumental note. The `settings.lyrics` `ask` / `on` / `off` choice is offered inline (`:670-684`); a loading skeleton shows while `lyrics.loading` (`:685-690`).
- Browse (`:823-984`): a `Segmented` of the three shelves (`SHELVES` `:50-54`, `Segmented` at `:825`), a playlist sort menu (`SORTS` `:55-59`, `Menu` at `:851`, shown for playlists when not searching `:837`), `Search` (`:866`), then playlist cards, recent cards or queue rows. `cards` picks search results, a shelf, or the queue (`:108-115`); `loadingCards` shows skeleton cards (`:916-930`).
- Opened playlist (`:718-822`): back button, a `Search` filter over the tracks (`listQuery`, `filterTracks` from `modules/spotify.ts`), track rows, skeleton rows while `spotify.list` loads (`:793-805`), and failed or empty notes (`:809-813`).
- Connect (`:985-1120`): `ConnectCrest` and copy chosen by `phase` (`:135-145`: `ready`, `waiting`, `connected`, `error`, `byo1`, `byo2`). `byo1` and `byo2` are the custom-client-id steps; `REDIRECT` (`:320`) is the loopback URL that `copyRedirect` (`:311-318`) puts on the clipboard. Failure copy comes from `connectFailure` (`:134`).
- Bottom: `MusicDock` (`:1168`) with `view`, `linked` and `go` as the view switch. Its output menu is `OutputPicker`, reached through `MusicDock` (see [audio-outputs](audio-outputs.md)).
- Effects, attached to `.stage` (`:399-403`):
  - `syncClock` (`:165-170`): 100 ms tick while playing in the playing or lyrics view.
  - `syncTrackWaveform` (`:174-178`): `waveform.follow` for recorded tracks with a known duration.
  - `syncFeel` (`:180-184`): `targetFeel` (`:147-163`) through `onfeel` to the mascot.
  - `syncSpotify` (`:192-214`): `loadShelf` and `sync` after a track change (600 ms) or 350 ms otherwise. A `sync` poll runs every 8 s while playing or 20 s while paused (`:208`), only when the clock comes from Spotify (no SMTC session, or SMTC without a duration, `:197`). The comment above it (`:186`) says 5/15 s; the code is 8/20 s.
  - `syncLyrics` (`:216-228`): `lyrics.load` 350 ms after a change, only when `settings.lyrics` is `"on"` (`:218`).
- Controls: `control` (`:230-234`) calls `media.control` for SMTC and `spotify.transport` otherwise; `seek` (`:236-240`) seeks SMTC when it can, else Spotify.
- Motion: `morph` (`:250-260`) wraps view changes in `document.startViewTransition`, skipped when reduced motion or calm is on (`:251-252`). Shared pieces carry `view-transition-name` through `vt()` (`:248`).
- Page frame: `Shelf` from `apps/desktop/src/lib/island/Shelf.svelte` (imported at `:4`; used at `:377-1170` with `backdrop`, `body` and `bottom` snippets).

## Connected to

- **owns:** none. [music-bar](music-bar.md) is a sibling on Home, not a child.
- **owned-by:** [island-shell](../island/island-shell.md) (the island loads the page through `LOADERS.music`, `apps/desktop/src/lib/island/Island.svelte:72`).
- **joins:** [playback-merge](playback-merge.md) (`Playback` and the shelf helpers); [spotify-web-api](spotify-web-api.md) (every transport and browse call); [spotify-sign-in](spotify-sign-in.md) (the connect flow); [lyrics-view](lyrics-view.md) and [lyrics-lookup](lyrics-lookup.md) (`lyrics.load`); [media-store](media-store.md) (SMTC session and controls); [waveform-envelope](waveform-envelope.md) and [silk-wave](silk-wave.md) (seek bar); [visualizer-frames](visualizer-frames.md) via the waveform store; [audio-outputs](audio-outputs.md) via `MusicDock`.
- **looks-like-but-is-not:** [music-bar](music-bar.md), which shows the same track in a strip on Home.

## If you change this

- **Hits:** the `Playback` shape (`apps/desktop/src/lib/modules/spotify.ts:5-14`); the store APIs in `apps/desktop/src/lib/modules/spotify.svelte.ts`; `settings.lyrics` gate `:215`; the `SilkWave` props (`:510`, `:624`); the `SlumberHorizon` empty art (`:1125`); the `MusicDock` props (`:1168`); `apps/desktop/AGENTS.md` lists the page as a lazy chunk.
- **Does not hit:** the Rust backend; the island window.

## See

- Source: `apps/desktop/src/lib/pages/Music.svelte`
- Rules: `apps/desktop/AGENTS.md`
