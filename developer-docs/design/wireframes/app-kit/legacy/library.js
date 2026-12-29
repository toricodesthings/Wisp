// Shared Spotify Library wireframe kit: sample playlists/tracks, shelf chips, search capsule, cards, track rows and the Music dock.
(() => {
    const M = MusicKit;
    const { shelf } = Shell;

    const PLAYLISTS = [
        { cover: "lanterns", name: "Lantern Dusk", count: 34, len: "2 h 11 min", playing: true },
        { cover: "terrace", name: "Rainy Terrace", count: 48, len: "3 h 02 min" },
        { cover: "cedar", name: "Moss & Cedar", count: 22, len: "1 h 24 min" },
        { cover: "starlight", name: "Starlight Drift", count: 126, len: "7 h 40 min" },
        { cover: "hearth", name: "Hearth & Tea", count: 19, len: "1 h 06 min" },
        { cover: "kyoto", name: "Night Rain in Kyoto", count: 57, len: "3 h 31 min" },
        { cover: "terrace", name: "Blue Hour Ferry", count: 41, len: "2 h 38 min" },
        { cover: "cedar", name: "Forest Study", count: 88, len: "5 h 12 min" },
        { cover: "starlight", name: "First Frost", count: 27, len: "1 h 49 min" },
        { cover: "lanterns", name: "Festival Lights", count: 63, len: "3 h 57 min" },
    ];

    const TRACKS = [
        { cover: "lanterns", title: "Paper Lanterns", artist: "Aoi Mori", album: "Quiet Horizons", dur: "4:10", playing: true },
        { cover: "hearth", title: "Tea by the Window", artist: "Aoi Mori", album: "Quiet Horizons", dur: "3:44" },
        { cover: "terrace", title: "Rain on the Terrace", artist: "Sora & The Pines", album: "Blue Hour", dur: "4:22" },
        { cover: "cedar", title: "Cedar Wind", artist: "Kaito Ren", album: "Moss & Cedar", dur: "3:18" },
        { cover: "starlight", title: "First Frost", artist: "Mina Oka", album: "Winterlight", dur: "5:02" },
        { cover: "kyoto", title: "Midnight Rain in Kyoto", artist: "Haru Ambient", album: "Night Walks", dur: "6:12" },
        { cover: "terrace", title: "Ferry Lights", artist: "Sora & The Pines", album: "Blue Hour", dur: "3:57" },
        { cover: "hearth", title: "Embers in the Eaves", artist: "Aoi Mori", album: "Quiet Horizons", dur: "4:31" },
        { cover: "lanterns", title: "Rainlight Waltz", artist: "Lio Hana", album: "Paper Moons", dur: "3:26" },
        { cover: "cedar", title: "Pine Hollow", artist: "Kaito Ren", album: "Moss & Cedar", dur: "4:48" },
    ];

    const SORTS = ["Recent", "A–Z", "Most tracks"];

    const PATHS = {
        back: '<path d="M19 12H5M11 6l-6 6 6 6"/>',
        sort: '<path d="M7 5v14M4 16l3 3 3-3M17 19V5M14 8l3-3 3 3"/>',
        close: '<path d="M7 7l10 10M17 7 7 17"/>',
    };
    const ic = (name, size = 16) =>
        PATHS[name]
            ? `<svg class="icon" width="${size}" height="${size}" viewBox="0 0 24 24" aria-hidden="true">${PATHS[name]}</svg>`
            : M.icon(name, size);

    const dock = () => `<div class="dock">
        <div class="dock-l">${M.outputPill()}</div>
        <div class="dock-c">${M.seg(
            [
                ["disc", "Playing"],
                ["lyrics", "Lyrics"],
                ["library", "Browse"],
            ],
            "Browse",
        )}</div>
        <div class="dock-r">${M.volumeControl(68, 84)}</div>
    </div>`;

    const frame = (stage, { pose = "neutral", gazeY = 0.7, wash = "#d9895b" } = {}) =>
        shelf(
            `<div class="cover-atmos" style="--wash:${wash};--wash-x:30%;--wash-y:52%"></div>` +
                M.head(pose, { gazeY }) +
                stage +
                dock(),
            "music-shelf",
        );

    const chips = (active = "Playlists") =>
        `<span class="lib-seg" data-spec="Shelves · sliding mark">${["Recently played", "Playlists", "Up next"]
            .map((c) => `<span class="${c === active ? "on" : ""}">${c}</span>`)
            .join("")}</span>`;

    const search = (text = "", { placeholder = "Search Spotify…", width = 176, focused = false, count = "" } = {}) =>
        `<span class="lib-search${focused ? " focus" : ""}" style="width:${width}px" data-spec="Search · ${width} px">${M.icon("search", 13)}<span class="${text ? "q" : "ph"}">${text || placeholder}</span>${focused ? '<i class="caret"></i>' : ""}${count ? `<span class="n">${count}</span>` : ""}</span>`;

    const playFab = (size = 30) =>
        `<span class="fab lit" style="width:${size}px;height:${size}px">${M.icon("playSm", Math.round(size * 0.46))}</span>`;
    const liveFab = (size = 30) =>
        `<span class="fab lit live" style="width:${size}px;height:${size}px">${M.icon("wave", Math.round(size * 0.44))}</span>`;

    // Square shelf card; hover lifts the plate, zooms the art and reveals the play button.
    const card = (p, { size = 136, hover = false } = {}) =>
        `<div class="lib-card${p.playing ? " on" : ""}${hover ? " hover" : ""}" style="--art:${size}px">
            <div class="lib-art">${M.art(p.cover, size, size > 100 ? 14 : 12)}${
                p.playing ? liveFab(size > 100 ? 30 : 26) : hover ? playFab(size > 100 ? 30 : 26) : ""
            }</div>
            <div class="lib-name">${p.name}</div>
            <div class="lib-sub">Playlist · ${p.count} tracks</div>
        </div>`;

    const mark = (text, q) => (q ? text.replace(new RegExp(`(${q})`, "i"), "<mark>$1</mark>") : text);

    // Track row: index (or live bars), 32 px art, title/artist, optional album, duration.
    const row = (t, i, { hover = false, album = true, q = "", art = 32 } = {}) =>
        `<div class="trk${t.playing ? " on" : ""}${hover ? " hover" : ""}">
            <span class="ix">${t.playing ? M.icon("wave", 13) : hover ? M.icon("playSm", 12) : i + 1}</span>
            ${M.art(t.cover, art, 7)}
            <span class="tt"><span class="t1">${mark(t.title, q)}</span><span class="t2">${mark(t.artist, q)}</span></span>
            ${album ? `<span class="al">${mark(t.album, q)}</span>` : ""}
            <span class="du">${t.dur}</span>
        </div>`;

    const sortMenu = (active = "Recent") =>
        `<div class="music-menu lib-menu" role="menu" data-spec="Sort · 3 choices, remembered">${SORTS.map(
            (s) =>
                `<div class="row${s === active ? " on" : ""}" role="menuitemradio">${s}${
                    s === active ? `<span class="check">${M.icon("check", 14)}</span>` : ""
                }</div>`,
        ).join("")}</div>`;

    window.LibraryKit = { ic, PLAYLISTS, TRACKS, SORTS, frame, chips, search, card, row, playFab, liveFab, sortMenu, mark };
})();
