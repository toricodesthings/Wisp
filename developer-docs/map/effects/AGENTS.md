# developer-docs/map/effects — what a change hits

Find the cards to open before changing shared code. Catalog only; if a row and a card disagree, fix the card.

## Inputs

- Load: only the cluster file below that owns the code you are changing.
- Skip: every other cluster file and all of `../objects/`.

## Clusters

| Changing code in | Open |
| --- | --- |
| Island window, states, sizes, springs, Tauri commands, tray, hotkey | [island.md](island.md) |
| Primitives, shared components, Home, Settings, Customize, settings store | [ui.md](ui.md) |
| Media session, Spotify, lyrics, waveform, audio outputs, Music page | [music.md](music.md) |
| Clock, timers, weather, location, finance | [world.md](world.md) |
| System page, sampler, network, speed test, sensors service, PawnIO | [machine.md](machine.md) |
| Notes files, editor, saver, export | [notes.md](notes.md) |
| Eyes, rig, moods, face | [mascot.md](mascot.md) |
| Logging, http, backdrop, build, release, lint, preview, landing | [platform.md](platform.md) |

## Process

1. Open only the cards listed for your change row.
2. Follow a hit's own card only if you also change that target (each **Hits** list is first-order).
3. Re-read cited files before trusting any `stale` card.

## Check

Every changed file appears in a **Hits** list you opened, or add the missing row.
