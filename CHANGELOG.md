# Changelog

What changed in Wisp, newest first.

Format: [Keep a Changelog](https://keepachangelog.com/en/1.1.0/). Versions follow [Semantic Versioning](https://semver.org/): MAJOR for big releases, MINOR when a feature is added, changed, or removed, PATCH for fixes and tweaks. Each release starts with a one-line summary, then bullets under `### Added`, `### Changed`, `### Removed`, or `### Fixed`. One change per bullet, one line each: 120 characters at most.

## [Unreleased]

## [1.6.3] - 2027-01-01

Settings now has a place for notifications, with a test you can send yourself.

### Added

- Notification settings have their own group, with a test that closes Wisp and sends one 2 seconds later.

## [1.6.2] - 2027-01-01

Small upkeep release.

### Fixed

- Updated the bundled Sora font.

## [1.6.1] - 2027-01-01

Wisp now shows when it is updating, and tells you once it has.

### Added

- Updating now shows a progress bar before Wisp restarts, then says which version you are on.

## [1.6.0] - 2027-01-01

Your Windows notifications now arrive at the top, in Wisp, with a bell that keeps them.

### Added

- Windows notifications arrive at the top in Wisp instead of the bottom right, buttons and replies included.
- A bell next to Settings keeps your notifications, grouped by app, with undo when you clear them.

### Changed

- Wisp's eyes are redrawn with finer lashes and eyeliner, and act each emotion with more life.

## [1.5.3] - 2026-12-31

A library update for Wisp on Linux.

### Fixed

- Updated a library Wisp uses on Linux.

## [1.5.2] - 2026-12-31

Newer Linux libraries, with no change to how Wisp looks or works.

### Fixed

- Updated the libraries that keep Wisp to one running copy on Linux.

## [1.5.1] - 2026-12-31

Unified brand logo, favicon, and desktop icon filenames with a light-mode variant.

### Changed

- Unified logo, favicon, and desktop icon filenames, added a light-mode logo, and dropped unused icon sizes.

## [1.5.0] - 2026-12-29

Sign in with your Mistwood account and see your profile in Wisp.

### Added

- Sign in with your Mistwood account and see your name, picture and email on a new Profile page.
- A profile button next to Settings, showing your Mistwood picture once you sign in.
- Wisp's eyes react on the Profile page: curious, pondering while you sign in, and delighted once you're in.

### Changed

- The hover preview shows the current weather icon beside the temperature, with a moon on clear nights.

## [1.4.5] - 2026-12-29

Wisp sits evenly around its eyes, and every page has more room.

### Changed

- The hover preview and live timer now sit evenly around the eyes, and are only as wide as they need to be.
- The hover preview shows the time without am or pm.
- The weather prompt has clearer text and larger, equal buttons, and says that it uses your location.
- Clock, System, Finance, Notes and Settings have more space between things.
- Finance's bottom bar now has its views in the middle, with the live status on the left.
- Hover previews and pages now fade in instead of snapping into place.
- Vertical Home keeps the stopwatch beside the timer while the weather prompt is showing.
- Corners are rounder across the whole app.
- Pages has its own section in Settings, so General is shorter.
- Dragged notes follow your pointer, show where they will land, and slide into place.
- Settings, System and Finance fade between views, and system dials glide to each new reading.
- Reduced motion and Calm now fade gently instead of switching instantly.
- Quiet text is easier to read, and note checkboxes are easier to click.

### Fixed

- "Choose a place" is no longer cut off in the Vertical layout.
- Customize sliders and eye colours no longer spill out of their cards.
- Volume and Customize sliders are easier to grab.
- Customize percentages stay inside their cards, also with larger text.
- Dragging a market to a new place now always drops it, and Esc cancels only the drag.
- Clicks are no longer ignored while Music changes view.
- Menus and Notes no longer flash when closed early.
- Rows and switches fade their colour on hover again.
- Home offers to try again when weather can't load, instead of asking for your location again.
- Long notices, such as a long break starting, no longer touch the edge of the glass.

## [1.4.4] - 2026-12-29

Tidies Wisp under the hood and fixes a false network speed spike.

### Fixed

- Network speeds no longer jump to a huge number when the network adapter resets its counters.

## [1.4.3] - 2026-12-29

Wisp gets its own logo across Windows and the About page.

### Changed

- Wisp now shows its own logo in the taskbar, Task Manager, tray, installer and the About page.

## [1.4.2] - 2026-12-27

### Fixed

- Every library Wisp is built with is up to date, including security updates.

## [1.4.1] - 2026-12-27

Wisp now installs like any app, updates itself, and is much lighter on memory. 1.4.0 was never published; it's all here.

### Added

- Release installers for Windows and Linux, published with each version.
- Updates in Settings → About: checks when Wisp opens, installs on click, or automatically if you turn it on.

### Changed

- Wisp uses about a quarter to a third of the memory it did at rest, and far less while the screen is off.
- Wisp goes to sleep while the screen is off or a fullscreen app hides it, unless a timer is running.
- Wisp draws without the graphics card, so it uses about a third more processor time while open.

### Fixed

- Pressing Escape while editing the timer now restores the old time.
- Screen readers now read values on the timer, stopwatch laps, hourly weather and price chart as you move through them.

## [1.3.0] - 2026-12-11

### Changed

- Sharper alignment, concentric corners, consistent buttons, and a tighter type scale across every page.
- Finance and System views now align flush with the top tab bar and bottom dock controls.

### Fixed

- Unified the spacing below the mascot header strip so every page starts at the same vertical offset.

## [1.2.4] - 2026-12-10

Your notes stay safe when one can't be opened, and undoing a delete keeps your last words.

### Fixed

- A note that can't be opened now says so instead of opening blank, so its text is never saved over.
- Undoing a note delete keeps everything you typed just before deleting it.

## [1.2.3] - 2026-12-10

### Fixed

- Music waveform reacts live when a player omits track length and uses Spotify's timer when Windows omits it.
- Music waveform follows the song at any player volume and shows a clearer gap between loud and quiet parts.

## [1.2.2] - 2026-12-03

### Changed

- Privacy → Location now offers Windows location, Manual (saved city without location permission), and Off.

### Fixed

- Opening Wisp and switching to Music now animate smoothly with a GPU-composited waveform playhead.

## [1.2.1] - 2026-12-03

### Changed

- Backdrop blur and Mica wallpaper tinting now follow whichever monitor Wisp is on.

### Fixed

- Leaving the Network tab stops background pings, and live market sockets reconnect cleanly after sleep or drops.
- Spotify sign-in ignores empty browser preconnects, and PDF export works when user folder names contain `#` or `%`.
- Notes recover any unindexed note files after a crash, and market headlines keep `<` symbols intact.

## [1.2.0] - 2026-12-03

- Added a Notes page with a shelf, a board, Word-style formatting and autosave.
- Notes can be copied or saved as Markdown, text, Word or PDF.

## [1.1.1] - 2026-12-02

- Wisp now rests near zero CPU and GPU when idle or asleep, opens faster, and uses far less memory and data.

## [1.1.0] - 2026-12-02

- Crypto charts now load their history from Kraken, falling back to Yahoo if a pair isn't listed.
- New Customize page in Settings: pick eye colour, shape the resting face and preview every expression.
- Settings scrolls when a section is taller than the island, and its dropdowns and Undo use the shared buttons.

## [1.0.5] - 2026-12-02

- Click anywhere on the Home music strip to open the Music page, in every layout.
- Home has more room: the clock, timer and weather no longer crowd each other.
- Music page: smoother view changes, a fitted Browse search and clearer Spotify setup.
- Card titles match everywhere: Sentiment and System cards share one larger, clearer header.
- New headlines slide in at the top of Market headlines and ease the others down.
- Music Browse: playlists and Up next show a scrollbar, the header fits every sort, and the Up next card hugs its text.
- The resting island is slimmer, and it and its wisp are a touch smaller, including the hover preview.
- Long song titles in the hover preview now scroll as a marquee instead of clipping.
- The Music waveform follows quiet and loud moments on mastered songs, reacts faster and keeps each song's shape.

## [1.0.4] - 2026-12-01

- The Clock page's tool switcher fits the narrow layout and no longer shifts when a tool starts running.
- Clock tools fade in when you switch, and the timer handle glides to its new time.
- Timer and Pomodoro editing share one set of up/down arrows, now inside each box and easy to click.
- Reset is a labelled button, and disabled buttons look quieter in light mode.
- The Pomodoro menu fits without scrolling, with plainer round labels and no repeated break lengths.
- The analog clock drops its tiny numerals, and the Timer and Pomodoro icons are easier to tell apart.

## [1.0.3] - 2026-12-01

- Picking a day on the Weather page now charts that whole day, so it matches the day's high and low.
- Wind speed follows your temperature unit: mph with °F, km/h with °C.
- Weather chart labels, rain chances and keyboard focus rings are easier to see in light and dark mode.

## [1.0.2] - 2026-12-01

- System VRAM stays steady across refreshes, and switching networks no longer spikes speeds or falsely reads offline.
- Switching weather back to Windows location refreshes right away, and Settings search gives focus back when closed.
- Wallpaper and transparency changes update live, Calm motion stills sleeping Zs, and audio switching recovers cleanly.

## [1.0.1] - 2026-12-01

- System page is steadier: smoother heat glow, tidier drives and threads, and a calmer offline Network view.

## [1.0.0] - 2026-12-01

- System page shows CPU, GPU, memory and drives at a glance, with heat, power mode and a last-minute view.
- Network tab shows your connection, where it breaks and what's moving, with a built-in speed test.
- Weather, Finance, Music, System and place search show a soft outline of the page while they load, with no jumps.
- CPU temperature can be turned on once with Allow; it installs a signed sensor driver you can remove in Settings.

## [0.10.0] - 2026-12-01

- Finance search bar no longer stretches to half the page height.
- Click the wisp to go Home from any page; the Home tab is gone, freeing room in the page bar.
- Settings › Pages lets you reorder pages and turn Music, Weather or Finance off.
- When pages outgrow the bar, the last slot becomes More and opens a list of the rest on hover.
- Covers and buttons inside cards now curve in line with their card corners.
- Wisp's glass is now truly neutral in dark and light mode, and menus and tooltips are see-through glass.

## [0.9.0] - 2026-11-30

- Clock adds a Pomodoro focus tab with a round chain and cadence menu; Timer adjusts directly on the big readout.
- Sound output menus fit inside the island, scroll when long, and open and close smoothly.
- Buttons, switchers and keycaps look the same on every page, with one focus ring and gentle hovers.

## [0.8.0] - 2026-11-30

- Wisp no longer says a timer is done at sign-in when it ended long before.
- Wisp stays hidden behind fullscreen apps when music or a timer changes in the background.
- Finding your location or skipping a track no longer freezes the island.
- Wisp uses less CPU during long sessions of switching between music and video.
- Wisp thinks while you type in Wisp, focuses when you type in other apps, and reacts across Finance.
- Finance splits into All, Stocks and Crypto, with recent searches, headline filters and a search tray to pin markets.
- Search fields match everywhere and animate one focus ring; Music and Finance view tabs share size and icons.
- Dark glass and Mica let less light through, so text stays readable over bright wallpapers.
- The wisp's eyes sparkle more, look around more visibly, relax when you stop moving, and light up as you hover.

## [0.7.0] - 2026-11-30

### Added

- New Finance page with live multi-market watchlists, rolling prices, line and candle charts, sentiment, and headlines.
- Display currency setting (USD, CAD, EUR, GBP, JPY, AUD, CHF) under Settings › Appearance › Units.
- Music page now has synced lyrics, Spotify browsing, search and one-tap resume, and a Spotify sign-in.
- Settings › Privacy shows your Spotify account and a lyrics lookup choice.

### Changed

- Refined Home's bottom music bar with a centered silk waveform, circular volume ring, and idle output switcher.
- The music bars in the folded island now move to the real audio playing on your PC.
- The folded music pill now shows album artwork in a squircle frame and tighter, unified live-pill spacing.
- Lyrics glide line to line, Playing and Lyrics morph into each other, and long song titles scroll.
- Browse lists all your playlists with sorting; open one to search its tracks and play from any song.

## [0.6.0] - 2026-11-28

### Added

- New Music page with a live silk-wrapped waveform scrubber, timeline seeking, and audio output switching.
- Wisp now sits on live refractive Windows glass that blurs apps and desktop behind it, with a solid fallback.

### Changed

- The music bars in the folded island now move to the real audio playing on your PC.

## [0.5.0] - 2026-11-28

### Added

- New 12-hour / 24-hour time format setting under Settings › Appearance.
- New Privacy tab in Settings for managing weather location.

### Changed

- Reorganised Settings into grouped sections, moving Clock face and Temperature into Appearance.
- Redesigned Home widgets with backlit radial timer and weather alcoves flanking an open celestial clock.
- Redesigned Clock page with a 24-hour sky horizon, cool night arc, and a frameless analog face.
- Timer now has a draggable ember fuse, adaptive time ticks, and direct custom duration entry.
- Stopwatch now shows laps as a clean horizontal split ribbon with hover inspection and Undo-backed reset.

## [0.4.0] - 2026-11-27

### Added

- New Weather page: the next 24 hours as a sky you can scrub, and the week at a glance.
- The weather outside now falls softly behind the Weather page: rain, snow, freezing rain and fog.
- The wisp feels the forecast: scrub into the night and it gets sleepy, find snow and it lights up.

### Fixed

- Freezing rain and snow are now named correctly in the weather widget.

## [0.3.0] - 2026-11-27

### Added

- The wisp blushes when you open it, greets you when you come back and looks puzzled while something loads.

### Changed

- Sleep at night is now Sleep when idle: the wisp dozes whenever you step away, sooner at night.
- The wisp also looks focused while a stopwatch runs.
- The live timer, stopwatch and music in the pill are larger and sit evenly either side of the wisp.
- Page tabs, Settings and Done are larger and centred on the wisp, in step with the widget buttons.

### Fixed

- Buttons and switchers now light up on hover, and the switcher's highlight slides to your pick.
- Calm motion now also stills buttons, tint swatches and the weather glow.

## [0.2.0] - 2026-11-27

### Added

- Wisp hangs from the top edge of your screen like a notch, stays above other windows and opens with a click.
- Open Wisp from its tray icon or with Ctrl+Alt+Space.
- Opening and closing Wisp is a soft spring that pours out of the notch and drains back into it.
- Wisp starts with Windows; switch that off from the tray icon.
- Open Wisp to a Home page: the time, weather, a timer and what's playing, all at a glance.
- Hover the notch to peek at the time and whatever is running; click the peek to open Wisp.
- A running timer, stopwatch or music stays visible in the notch; switch it off in Settings.
- Click anywhere outside Wisp to close it.
- Show temperatures in °C or °F; Wisp picks one for your region until you choose.
- A Clock page with sunrise and sunset, a timer and a stopwatch.
- Control music from any player, or pick your sound output and volume before anything has played.
- When a timer ends, Wisp shows it for a moment with a happy look, then shrinks back.
- Settings for startup, fullscreen, weather location, the wisp's behaviour and the layout.
- Choose the wide Horizon layout or the tall Vertical one.
- Wisp hides while a game or video is fullscreen and comes back when it ends.
- The wisp looks focused while a timer runs and gets sleepy late at night.
- The wisp's eyes follow your pointer anywhere on screen.
- Pick the wisp's eye colour in Settings; it starts icy blue, and the accent colour follows unless you switch it off.
