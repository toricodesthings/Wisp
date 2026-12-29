---
type: object
cluster: music
universe: live
status: verified
description: MusicBar: the Home strip that shows the playing track, its silk wave, seek and output controls
cites: [apps/desktop/src/lib/ui/MusicBar.svelte, apps/desktop/src/lib/pages/Home.svelte, apps/desktop/src/lib/modules/media.svelte.ts, apps/desktop/src/lib/modules/spotify.ts, apps/desktop/src/lib/modules/waveform.svelte.ts]
stamp: 2e4ff7c66cee
---

# Music bar

The strip on Home that shows what is playing, with the silk wave, a seek control and the output picker. It opens the Music page on click. Product word: "music bar"; code: `MusicBar`.

## Why this shape

It reads the same merged `Playback` as the Music page, so both show one track. The horizon layout gets its own ribbon behaviour: it keeps the waveform following and refreshes Spotify timing when SMTC gives no duration.

## Shape

- Mounted by `apps/desktop/src/lib/pages/Home.svelte:107`, which passes `onopenmusic` to navigate to the Music page.
- Derives `playback` from `mergePlaybackSource` `apps/desktop/src/lib/ui/MusicBar.svelte:25`; timing `:39`; wash from the cover colour `:40`; horizon flag `:26`.
- Horizon ribbon sync `syncRibbon` `:68-80`: follows the waveform `:72`; asks Spotify to sync 500 ms after a new SMTC hash without duration `:53-60`; ticks a clock every 200 ms while playing `:62-66`.
- Seek: `seekBar` `:46-50` uses SMTC when seekable, else Spotify transport.
- Children: `OutputPicker` `:105`, `SilkWave` `:150`, `BottomBar`, `VolumeRing`.

## Connected to

- **owns:** none
- **owned-by:** [home-page](../ui/home-page.md) (`apps/desktop/src/lib/pages/Home.svelte:107` mounts it)
- **joins:** [playback-merge](playback-merge.md); [silk-wave](silk-wave.md); [audio-outputs](audio-outputs.md); [media-store](media-store.md); [music-page](music-page.md) (opened on click).
- **looks-like-but-is-not:** [music-page](music-page.md). The bar is a summary; the page holds browsing, lyrics and sign-in.

## If you change this

- **Hits:** the `layout` prop and the horizon branches (`apps/desktop/src/lib/ui/MusicBar.svelte:26`, `:68-80`); `Playback` fields used here; `SilkWave` props at `:150`; `apps/desktop/src/lib/pages/Home.svelte:107`.
- **Does not hit:** the Music page code; the Spotify store internals.

## See

- Source: `apps/desktop/src/lib/ui/MusicBar.svelte`
- Rules: `apps/desktop/AGENTS.md`
