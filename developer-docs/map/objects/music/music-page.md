---
type: object
cluster: music
universe: live
status: verified
description: Music page (pages/Music.svelte): views, Spotify shelves and playlists, sign-in steps, lyrics
cites: [apps/desktop/src/lib/pages/Music.svelte, apps/desktop/src/lib/modules/spotify.svelte.ts, apps/desktop/src/lib/modules/spotify.ts, apps/desktop/src/lib/modules/media.svelte.ts, apps/desktop/src/lib/modules/media.ts, apps/desktop/src/lib/modules/waveform.svelte.ts, apps/desktop/src/lib/modules/lyrics.svelte.ts, apps/desktop/src/lib/modules/lyrics.ts, apps/desktop/src/lib/island/Island.svelte, apps/desktop/src/lib/island/Shelf.svelte, apps/desktop/src/lib/ui/MusicDock.svelte, apps/desktop/src/lib/ui/SlumberHorizon.svelte, apps/desktop/src/lib/ui/SilkWave.svelte]
stamp: d6088db97a37
---

# Music page

The full Music view: what is playing, lyrics, Spotify shelves (recent, playlists, up next), an opened playlist's track list, search, and Spotify sign-in. Product word: "Music"; code: `Music.svelte`. The file is 2345 lines; this card covers its views and effects, not every line of markup.

## Why this shape

The page is a view over three stores (media, Spotify, lyrics) and one merged `Playback`. Each side effect (clock tick, waveform follow, mascot feel, Spotify sync, lyrics load) is a Svelte attachment on the `.stage` element (`apps/desktop/src/lib/pages/Music.svelte:439-443`), so it starts and stops with its inputs.

## Shape

- Inputs: `media.session` and `spotify.player` merged by `mergePlaybackSource` (`apps/desktop/src/lib/pages/Music.svelte:73-74`); `linked` is `spotify.connected` (`:75`); `rich` means a Spotify session on a linked account (`:77`). The playhead uses `currentPosition` and `trackTiming` from `apps/desktop/src/lib/modules/media.ts` (`:9`, `:89-101`).
- Views: `view` state `:63` (`MusicView`); `shown` derives `idle`, `connect`, `browse`, `playing` or `lyrics` `:76-88`. Filter state `filter` (`recent`, `playlists`, `queue`) `:47`, `:62`.
- Empty state (`shown` idle, `:1059-1101`): skeleton while `spotify.syncing` (`:450-456`); otherwise the "Quiet on the desk" panel with `SlumberHorizon` (`:1063`) and, when linked, a quick-resume row of `spotify.quickResume` (`:1075-1099`).
- Playing (`:468-577`): hero band with cover art, a marquee title (`:481`), artist and album (`:495-500`), the next queued item when `rich` (`:504`), the `SilkWave` seek bar (`:341`), and transport buttons. Shuffle and repeat appear only when `rich` (`:544`, `:556`).
- Lyrics (`:578-650`): a mini bar, then synced lines centred on the sung line (`activeLine` from `activeLineIndex` at `:105`), plain text, or an instrumental note. The `settings.lyrics` `ask` / `on` / `off` choice is offered inline (`:601-610`); a loading skeleton shows while `lyrics.loading` (`:616-621`).
- Browse (`:758-923`): a `Segmented` of the three shelves (`SHELVES` `:48-52`, `Segmented` at `:760`), a playlist sort menu (`SORTS` `:53-57`, `Menu` at `:787`, shown for playlists when not searching `:773`), `Search` (`:802`), then playlist cards, recent cards or queue rows. `cards` picks search results, a shelf, or the queue (`:106-113`); `loadingCards` shows skeleton cards (`:852-866`).
- Opened playlist (`:651-757`): back button, a `Search` filter over the tracks (`listQuery`, `filterTracks` from `modules/spotify.ts`), track rows, skeleton rows while `spotify.list` loads (`:728-740`), and failed or empty notes (`:744-748`).
- Connect (`:924-1105`): `ConnectCrest` and copy chosen by `phase` (`:133-143`: `ready`, `waiting`, `connected`, `error`, `byo1`, `byo2`). `byo1` and `byo2` are the custom-client-id steps; `REDIRECT` (`:318`) is the loopback URL that `copyRedirect` (`:309-316`) puts on the clipboard. Failure copy comes from `connectFailure` (`:132`).
- Bottom: `MusicDock` (`:1106`) with `view`, `linked` and `go` as the view switch. Its output menu is `OutputPicker`, reached through `MusicDock` (see [audio-outputs](audio-outputs.md)).
- Effects, attached to `.stage` (`:440-444`):
  - `syncClock` (`:163-168`): 100 ms tick while playing in the playing or lyrics view.
  - `syncTrackWaveform` (`:172-176`): `waveform.follow` for recorded tracks with a known duration.
  - `syncFeel` (`:178-182`): `targetFeel` (`:145-161`) through `onfeel` to the mascot.
  - `syncSpotify` (`:190-212`): `loadShelf` and `sync` after a track change (600 ms) or 350 ms otherwise. A `sync` poll runs every 8 s while playing or 20 s while paused (`:206`), only when the clock comes from Spotify (no SMTC session, or SMTC without a duration, `:195`). The comment above it (`:184`) says 5/15 s; the code is 8/20 s.
  - `syncLyrics` (`:214-226`): `lyrics.load` 350 ms after a change, only when `settings.lyrics` is `"on"` (`:216`).
- Controls: `control` (`:228-232`) calls `media.control` for SMTC and `spotify.transport` otherwise; `seek` (`:234-238`) seeks SMTC when it can, else Spotify.
- Motion: `morph` (`:248-258`) wraps view changes in `document.startViewTransition`, skipped when reduced motion or calm is on (`:249-250`). Shared pieces carry `view-transition-name` through `vt()` (`:246`).
- Page frame: `Shelf` from `apps/desktop/src/lib/island/Shelf.svelte` (imported at `:5`; used at `:418-1108` with `backdrop`, `body` and `bottom` snippets).

## Connected to

- **owns:** none. [music-bar](music-bar.md) is a sibling on Home, not a child.
- **owned-by:** [island-shell](../island/island-shell.md) (the island loads the page through `LOADERS.music`, `apps/desktop/src/lib/island/Island.svelte:74`).
- **joins:** [playback-merge](playback-merge.md) (`Playback` and the shelf helpers); [spotify-web-api](spotify-web-api.md) (every transport and browse call); [spotify-sign-in](spotify-sign-in.md) (the connect flow); [lyrics-view](lyrics-view.md) and [lyrics-lookup](lyrics-lookup.md) (`lyrics.load`); [media-store](media-store.md) (SMTC session and controls); [waveform-envelope](waveform-envelope.md) and [silk-wave](silk-wave.md) (seek bar); [visualizer-frames](visualizer-frames.md) via the waveform store; [audio-outputs](audio-outputs.md) via `MusicDock`.
- **looks-like-but-is-not:** [music-bar](music-bar.md), which shows the same track in a strip on Home.

## If you change this

- **Hits:** the `Playback` shape (`apps/desktop/src/lib/modules/spotify.ts:5-14`); the store APIs in `apps/desktop/src/lib/modules/spotify.svelte.ts`; `settings.lyrics` gate `:213`; the `SilkWave` props (`:341`, `:341`); the `SlumberHorizon` empty art (`:1063`); the `MusicDock` props (`:1106`); `apps/desktop/AGENTS.md` lists the page as a lazy chunk.
- **Does not hit:** the Rust backend; the island window.

## See

- Source: `apps/desktop/src/lib/pages/Music.svelte`
- Rules: `apps/desktop/AGENTS.md`
