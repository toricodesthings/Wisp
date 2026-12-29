// Shared Music wireframe kit: 4-tab corners, music icons, painterly SVG covers, sample track/lyrics/Spotify data, and audio dock helpers.
(function () {
    const { icon: kitIcon, wisp, theme } = Kit;
    const isDay = theme === "day";
    const ground = isDay ? "#f8f6f3" : "#0b1426";

    const EXTRA = {
        shuffle:
            '<path d="M16 5h4v4M4 18l4.5-4.5M14.5 9.5 20 5M16 19h4v-4M4 6l16 13"/>',
        repeat:
            '<path d="M17 5l3 3-3 3"/><path d="M4 11V9a3 3 0 0 1 3-3h13"/><path d="M7 19l-3-3 3-3"/><path d="M20 13v2a3 3 0 0 1-3 3H4"/>',
        heart:
            '<path d="M12 19.5s-7-4.4-7-9.6A4.1 4.1 0 0 1 9.1 5.8c1.3 0 2.3.7 2.9 1.6.6-.9 1.6-1.6 2.9-1.6A4.1 4.1 0 0 1 19 9.9c0 5.2-7 9.6-7 9.6z"/>',
        heartFill:
            '<path d="M12 19.5s-7-4.4-7-9.6A4.1 4.1 0 0 1 9.1 5.8c1.3 0 2.3.7 2.9 1.6.6-.9 1.6-1.6 2.9-1.6A4.1 4.1 0 0 1 19 9.9c0 5.2-7 9.6-7 9.6z" fill="currentColor"/>',
        lyrics:
            '<path d="M5 7h10M5 12h14M5 17h8"/><circle cx="17.5" cy="16.5" r="2"/>',
        queue:
            '<path d="M4 7h11M4 12h8M4 17h8"/><path d="M16 12v6l4.5-3z" fill="currentColor" stroke="none"/>',
        library:
            '<rect x="4" y="5.5" width="6.5" height="6.5" rx="1.8"/><rect x="13.5" y="5.5" width="6.5" height="6.5" rx="1.8"/><rect x="4" y="14.5" width="6.5" height="4.5" rx="1.5"/><rect x="13.5" y="14.5" width="6.5" height="4.5" rx="1.5"/>',
        disc:
            '<circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="2.4"/>',
        search:
            '<circle cx="11" cy="11" r="6"/><path d="m19.5 19.5-3.8-3.8"/>',
        spotify:
            '<path fill="currentColor" stroke="none" d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm4.59 14.42c-.18.3-.56.39-.86.21-2.35-1.44-5.31-1.76-8.8-.96-.34.08-.67-.13-.75-.47-.08-.34.13-.67.47-.75 3.82-.87 7.1-.5 9.73 1.11.3.18.39.56.21.86zm1.22-2.72c-.23.37-.71.48-1.08.26-2.69-1.65-6.79-2.13-9.97-1.17-.42.13-.86-.11-.99-.53-.13-.42.11-.86.53-.99 3.63-1.1 8.15-.57 11.25 1.34.37.23.49.71.26 1.09zm.11-2.83C14.7 8.95 9.38 8.78 6.3 9.71c-.5.15-1.02-.13-1.17-.62-.15-.5.13-1.02.62-1.17 3.53-1.07 9.41-.86 13.12 1.34.45.27.59.84.33 1.29-.26.44-.84.59-1.28.32z"/>',
        arrowRight:
            '<path d="M5 12h14M13.5 6.5 19 12l-5.5 5.5"/>',
        playSm:
            '<path d="M8.5 6.5v11l9-5.5z" fill="currentColor" stroke="none"/>',
        prev:
            '<path d="M17 6.5v11L9.5 12zM7.5 6.5v11"/>',
        muted:
            '<path d="M5 9.5h3l4-3.5v12l-4-3.5H5z"/><path d="m16 9.5 5 5M21 9.5l-5 5"/>',
        wave:
            '<path d="M4 12v0M8 8v8M12 5v14M16 9v6M20 12v0" stroke-width="1.9"/>',
    };

    function icon(name, size = 18) {
        if (EXTRA[name]) {
            return `<svg class="icon" width="${size}" height="${size}" viewBox="0 0 24 24" aria-hidden="true">${EXTRA[name]}</svg>`;
        }
        return kitIcon(name, size);
    }

    // 4-tab corner pill showing Music as the new 4th page alongside Home, Clock and Weather.
    const PAGES = [
        ["home", "Home"],
        ["clock", "Clock"],
        ["partly", "Weather"],
        ["music", "Music"],
    ];
    const corners = (active = "Music") => Shell.corners(active, PAGES);

    const head = (pose = "content", gaze = { gazeY: 0.72 }) =>
        corners("Music") + `<div class="music-top"><div data-spec="Wisp · {h}px">${wisp(pose, 64, gaze)}</div></div>`;

    // Deterministic, painterly SVG album covers (zero network requests, atmospheric fantasy-indie aesthetic).
    let artUid = 0;
    const COVERS = {
        lanterns: (id) => `<svg viewBox="0 0 120 120" aria-hidden="true">
            <defs>
                <linearGradient id="sky-${id}" x1="0" y1="0" x2="0.2" y2="1">
                    <stop offset="0" stop-color="#2c214a"/><stop offset=".48" stop-color="#9e4d52"/><stop offset=".84" stop-color="#f0a262"/><stop offset="1" stop-color="#ffd89c"/>
                </linearGradient>
                <radialGradient id="sun-${id}" cx=".54" cy=".64" r=".32">
                    <stop offset="0" stop-color="#fff4d6"/><stop offset=".45" stop-color="#ffc98a" stop-opacity=".7"/><stop offset="1" stop-color="#ffc98a" stop-opacity="0"/>
                </radialGradient>
            </defs>
            <rect width="120" height="120" fill="url(#sky-${id})"/>
            <circle cx="65" cy="76" r="36" fill="url(#sun-${id})"/>
            <circle cx="65" cy="76" r="10.5" fill="#fff3d1"/>
            <circle cx="24" cy="24" r="1.1" fill="#fff5e0" opacity=".8"/><circle cx="88" cy="18" r=".9" fill="#fff5e0" opacity=".65"/><circle cx="101" cy="36" r="1.2" fill="#fff5e0" opacity=".55"/>
            <path d="M0 88 Q32 72 64 82 T120 79 V120 H0Z" fill="#3a233b" opacity=".85"/>
            <path d="M0 98 Q42 86 84 95 T120 92 V120 H0Z" fill="#181226"/>
            <circle cx="44" cy="56" r="2.2" fill="#ffe2a8" opacity=".85"/><circle cx="84" cy="48" r="1.7" fill="#ffe2a8" opacity=".7"/>
        </svg>`,
        kyoto: (id) => `<svg viewBox="0 0 120 120" aria-hidden="true">
            <defs>
                <linearGradient id="ky-${id}" x1="0" y1="0" x2="1" y2="1">
                    <stop offset="0" stop-color="#0e223d"/><stop offset=".55" stop-color="#1e4866"/><stop offset="1" stop-color="#4e8098"/>
                </linearGradient>
                <radialGradient id="kb-${id}" cx=".68" cy=".34" r=".42">
                    <stop offset="0" stop-color="#b8e4f5" stop-opacity=".75"/><stop offset="1" stop-color="#b8e4f5" stop-opacity="0"/>
                </radialGradient>
            </defs>
            <rect width="120" height="120" fill="url(#ky-${id})"/>
            <circle cx="82" cy="40" r="38" fill="url(#kb-${id})"/>
            <circle cx="32" cy="74" r="14" fill="#ffc98a" opacity=".28"/>
            <circle cx="32" cy="74" r="5" fill="#ffe3b5" opacity=".7"/>
            <path d="M22 14 L16 38 M52 8 L45 36 M90 22 L84 48 M74 58 L67 88 M38 42 L33 64" stroke="#d8f0ff" stroke-opacity=".35" stroke-width="1.3" stroke-linecap="round"/>
            <path d="M0 94 Q40 84 80 92 T120 88 V120 H0Z" fill="#091526" opacity=".9"/>
        </svg>`,
        terrace: (id) => `<svg viewBox="0 0 120 120" aria-hidden="true">
            <defs><linearGradient id="tr-${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#1b2d52"/><stop offset=".6" stop-color="#4d6896"/><stop offset="1" stop-color="#a8bdd6"/></linearGradient></defs>
            <rect width="120" height="120" fill="url(#tr-${id})"/>
            <circle cx="84" cy="34" r="13" fill="#f3ebd8" opacity=".92"/><circle cx="90" cy="31" r="12" fill="#2d446e"/>
            <path d="M0 84 C32 70 66 76 120 68 V120 H0Z" fill="#1b2944" opacity=".82"/>
            <path d="M0 98 C44 88 84 94 120 88 V120 H0Z" fill="#0f182c"/>
        </svg>`,
        cedar: (id) => `<svg viewBox="0 0 120 120" aria-hidden="true">
            <defs><linearGradient id="cd-${id}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#12302c"/><stop offset=".58" stop-color="#2c5e50"/><stop offset="1" stop-color="#87a685"/></linearGradient></defs>
            <rect width="120" height="120" fill="url(#cd-${id})"/>
            <circle cx="38" cy="36" r="24" fill="#ffe4a8" opacity=".32"/>
            <path d="M0 82 L26 52 L50 82 L76 46 L104 82 L120 64 V120 H0Z" fill="#132924" opacity=".9"/>
            <path d="M0 98 Q60 88 120 96 V120 H0Z" fill="#0a1816"/>
        </svg>`,
        starlight: (id) => `<svg viewBox="0 0 120 120" aria-hidden="true">
            <defs><linearGradient id="st-${id}" x1="0" y1="0" x2=".3" y2="1"><stop offset="0" stop-color="#101836"/><stop offset=".58" stop-color="#3a336b"/><stop offset="1" stop-color="#9e6d8e"/></linearGradient></defs>
            <rect width="120" height="120" fill="url(#st-${id})"/>
            <path d="M60 28 Q60 44 76 44 Q60 44 60 60 Q60 44 44 44 Q60 44 60 28Z" fill="#fbeedd" opacity=".92"/>
            <circle cx="28" cy="30" r="1.4" fill="#fbeedd" opacity=".75"/><circle cx="94" cy="26" r="1.1" fill="#fbeedd" opacity=".6"/><circle cx="88" cy="64" r="1.3" fill="#fbeedd" opacity=".5"/>
            <path d="M0 94 Q52 78 120 90 V120 H0Z" fill="#14132b"/>
        </svg>`,
        hearth: (id) => `<svg viewBox="0 0 120 120" aria-hidden="true">
            <defs><linearGradient id="hr-${id}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#452430"/><stop offset=".55" stop-color="#9e5347"/><stop offset="1" stop-color="#e8b37b"/></linearGradient></defs>
            <rect width="120" height="120" fill="url(#hr-${id})"/>
            <circle cx="60" cy="62" r="28" fill="#ffe1b0" opacity=".32"/>
            <circle cx="60" cy="62" r="12" fill="#fff2d4" opacity=".88"/>
            <path d="M0 94 Q60 82 120 94 V120 H0Z" fill="#2b1620" opacity=".88"/>
        </svg>`,
    };

    const art = (key, size, radius = 16, cls = "") =>
        `<div class="art ${cls}" style="width:${size}px;height:${size}px;border-radius:${radius}px;${radius < size / 2 ? "corner-shape:superellipse(1.3)" : ""}">${COVERS[key](++artUid)}</div>`;

    // Sample music state shared across all 3 directions for clean 1:1 comparison.
    const TRACK = {
        spotify: {
            title: "Paper Lanterns",
            artist: "Aoi Mori",
            album: "Quiet Horizons",
            cover: "lanterns",
            wash: "#d9895b",
            elapsed: "1:42",
            remaining: "-2:28",
            duration: "4:10",
            frac: 0.408,
            source: "Spotify",
            liked: true,
            shuffle: true,
            repeat: "off",
        },
        smtc: {
            title: "Midnight Rain in Kyoto",
            artist: "Haru Ambient",
            album: "YouTube Music · Edge",
            cover: "kyoto",
            wash: "#4e8db0",
            elapsed: "12:18",
            remaining: "-24:02",
            duration: "36:20",
            frac: 0.34,
            source: "Windows Media",
            liked: false,
            shuffle: false,
            repeat: "off",
        },
    };

    // Original cozy fantasy-folk lyrics for synced lyrics preview (index 2 is currently singing).
    const LYRICS = [
        { t: "1:28", line: "Slowly the embers gather in the eaves" },
        { t: "1:35", line: "Gold on the water where the willow leans" },
        { t: "1:42", line: "Paper lanterns drifting past the pines", active: true },
        { t: "1:50", line: "Holding a quiet light until the dawn" },
        { t: "1:59", line: "Every small melody stays warm in the glass" },
        { t: "2:08", line: "Soft as a breath across a twilight room" },
    ];

    const PLAYLISTS = [
        { cover: "lanterns", name: "Lantern Dusk", sub: "Playlist · 34 tracks", playing: true },
        { cover: "terrace", name: "Rainy Terrace", sub: "Playlist · 48 tracks" },
        { cover: "cedar", name: "Moss & Cedar", sub: "Album · Kaito Ren" },
        { cover: "starlight", name: "Starlight Drift", sub: "Liked Songs · 126" },
    ];

    const QUEUE = [
        { cover: "hearth", title: "Tea by the Window", artist: "Aoi Mori", dur: "3:44" },
        { cover: "terrace", title: "Blue Hour Ferry", artist: "Sora & The Pines", dur: "4:22" },
        { cover: "cedar", title: "Cedar Wind", artist: "Kaito Ren", dur: "3:18" },
        { cover: "starlight", title: "First Frost", artist: "Mina Oka", dur: "5:02" },
    ];

    // Deterministic organic waveform amplitudes (0.14 .. 1.0) so all 3 drafts show a believable acoustic envelope.
    function waveEnvelope(count) {
        const out = [];
        for (let i = 0; i < count; i++) {
            const u = i / (count - 1);
            const arch = Math.sin(Math.PI * u) * 0.55 + 0.45;
            const phrase = 0.55 + 0.45 * Math.sin(u * Math.PI * 5.2 + 0.6) * Math.cos(u * Math.PI * 2.1);
            const detail = 0.72 + 0.28 * Math.sin(i * 1.93 + 0.4) * Math.cos(i * 0.77);
            out.push(Math.max(0.14, Math.min(1, arch * phrase * detail)));
        }
        return out;
    }

    const DEVICES = [
        ["headphones", "Headphones", "Bluetooth · WH-1000XM5"],
        ["speaker", "Desk Speakers", "Realtek Audio"],
        ["monitor", "Monitor", "DELL U2723 · HDMI"],
    ];

    const outputMenu = () =>
        `<div class="music-menu" role="menu" data-spec="Audio outputs · instant switch">${DEVICES.map(
            ([ic, n, d], k) =>
                `<div class="row${k === 0 ? " on" : ""}" role="menuitemradio" aria-checked="${k === 0}">${kitIcon(ic, 16)}<div style="min-width:0"><div>${n}</div><div class="s">${d}</div></div>${k === 0 ? `<span class="check">${kitIcon("check", 16)}</span>` : ""}</div>`,
        ).join("")}</div>`;

    const outputPill = (open = false) =>
        `<span class="out-pill" aria-haspopup="menu" aria-expanded="${open}" data-spec="Output · tap to switch"><span class="out-orb">${kitIcon("headphones", 13)}</span><span>Headphones</span><span class="chev">${kitIcon("down", 13)}</span></span>${open ? outputMenu() : ""}`;

    const volumeControl = (pct = 68, width = 88) =>
        `<span class="vol-wrap" data-spec="Volume · scroll or drag">${kitIcon("speaker", 14)}<span class="vol-track" style="width:${width}px"><i style="width:${pct}%"></i><b style="left:${pct}%"></b></span><span class="vol-pct">${pct}%</span></span>`;

    const seg = (items, active) =>
        `<span class="m-seg" data-spec="View switcher">${items
            .map(([ic, label]) => `<span class="${label === active ? "on" : ""}">${icon(ic, 14)}${label}</span>`)
            .join("")}</span>`;

    const bloomDef = (id = "mbloom", sd = 3.2) =>
        `<filter id="${id}" x="-90%" y="-90%" width="280%" height="280%"><feGaussianBlur stdDeviation="${sd}"/></filter>`;

    const lanternDot = (cx, cy, r = 5, color = "var(--accent)", filterId = "mbloom") =>
        `<circle cx="${cx}" cy="${cy}" r="${(r * 2.5).toFixed(1)}" fill="${color}" opacity=".34" filter="url(#${filterId})"/><circle cx="${cx}" cy="${cy}" r="${r}" fill="${color}"/><circle cx="${cx}" cy="${cy}" r="${(r * 0.44).toFixed(1)}" fill="${ground}"/>`;

    window.MusicKit = {
        icon,
        corners,
        head,
        art,
        TRACK,
        LYRICS,
        PLAYLISTS,
        QUEUE,
        waveEnvelope,
        outputPill,
        outputMenu,
        volumeControl,
        seg,
        bloomDef,
        lanternDot,
        isDay,
        ground,
    };
})();
