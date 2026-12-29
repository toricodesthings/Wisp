// Shared System wireframe kit: 6-tab header, hardware icons, one sample machine (calm, hot, almost full, no sensor),
// the thermal ramp, rings, bars and history traces, so the three drafts compare 1:1.
(function () {
    const { icon: kitIcon, wisp, theme } = Kit;
    const day = theme === "day";

    const EXTRA = {
        system: '<rect x="7" y="7" width="10" height="10" rx="2"/><path d="M10 4v3M14 4v3M10 17v3M14 17v3M4 10h3M4 14h3M17 10h3M17 14h3"/>',
        gpu: '<rect x="3.5" y="7" width="17" height="10" rx="2"/><circle cx="14.5" cy="12" r="2.6"/><path d="M7 10.5h3M7 13.5h3M6.5 17v2.5M10 17v2.5"/>',
        memory: '<rect x="3.5" y="7.5" width="17" height="8" rx="1.5"/><path d="M7 10v3M10.5 10v3M14 10v3M17.5 10v3M6.5 15.5V18M17.5 15.5V18"/>',
        drive: '<rect x="4" y="6.5" width="16" height="11" rx="2.5"/><path d="M4 13h16"/><path d="M16.5 15.2h.01" stroke-width="2.2"/>',
        pulse: '<path d="M3.5 12h3l2-5 3.5 10 2.5-7 1.5 2h4.5"/>',
        bolt: '<path d="M13 3.5 6 13.5h5l-1 7 7-10h-5z"/>',
        finance: '<path d="M4 16.5 9.2 11.3 12.8 14.8 19.5 7.5"/><path d="M15.5 7.5h4v4"/>',
        out: '<path d="M10 5.5H6.5a1.5 1.5 0 0 0-1.5 1.5v10.5A1.5 1.5 0 0 0 6.5 19H17a1.5 1.5 0 0 0 1.5-1.5V14"/><path d="M13.5 4.5h6v6M19.5 4.5l-8 8"/>',
        lock: '<rect x="5.5" y="10.5" width="13" height="9" rx="2"/><path d="M8.5 10.5V8a3.5 3.5 0 0 1 7 0v2.5"/>',
    };
    const icon = (name, size = 18) =>
        EXTRA[name] ? `<svg class="icon" width="${size}" height="${size}" viewBox="0 0 24 24" aria-hidden="true">${EXTRA[name]}</svg>` : kitIcon(name, size);

    const PAGES = [
        ["home", "Home"],
        ["clock", "Clock"],
        ["partly", "Weather"],
        ["music", "Music"],
        ["finance", "Finance"],
        ["system", "System"],
    ];
    const corners = () => Shell.corners("System", PAGES);
    const head = (pose = "neutral", gaze = { gazeY: 0.7 }) =>
        corners() + `<div class="sys-top"><div data-spec="Wisp · {h}px">${wisp(pose, 64, gaze)}</div></div>`;

    // One plausible desktop: Ryzen 7 7800X3D, RTX 4070 SUPER, 32 GB DDR5-6000, two NVMe SSDs and a backup HDD.
    const THREADS = [42, 18, 61, 22, 35, 12, 71, 30, 26, 9, 48, 33, 15, 40, 24, 58];
    const CALM = {
        cpu: { name: "Processor", model: "Ryzen 7 7800X3D", maker: "AMD", tmax: 89, load: 34, temp: 58, ghz: "4.85", cores: 8, threads: THREADS, peak: 71 },
        gpu: { name: "Graphics", model: "GeForce RTX 4070 SUPER", maker: "NVIDIA", tmax: 90, load: 21, temp: 47, ghz: "2.31", vram: [3.1, 12], watts: 68, peak: 38 },
        mem: { used: 14.2, total: 32, cached: 9.6, speed: 6000, slots: "2 of 4" },
        drives: [
            { l: "C:", name: "Windows", kind: "SSD", used: 612, total: 931 },
            { l: "D:", name: "Games", kind: "SSD", used: 1410, total: 1863 },
            { l: "E:", name: "Backup", kind: "HDD", used: 1200, total: 3726 },
        ],
    };
    const HOT = {
        ...CALM,
        cpu: { ...CALM.cpu, load: 96, temp: 89, ghz: "5.05", threads: THREADS.map((t, i) => Math.min(100, 84 + ((t * 7 + i * 3) % 16))), peak: 100 },
        gpu: { ...CALM.gpu, load: 99, temp: 78, ghz: "2.61", vram: [10.4, 12], watts: 214, peak: 100 },
        mem: { ...CALM.mem, used: 23.8, cached: 5.1 },
    };
    const FULL = { ...CALM, drives: CALM.drives.map((d) => (d.l === "D:" ? { ...d, used: 1752 } : d)) };
    const NOSENSOR = { ...CALM, cpu: { ...CALM.cpu, temp: null }, gpu: { ...CALM.gpu, temp: null } };
    const SCENES = { calm: CALM, hot: HOT, full: FULL, nosensor: NOSENSOR };

    const size = (gb) => (gb >= 1000 ? `${(gb / 1000).toFixed(1)} TB` : `${Math.round(gb)} GB`);
    const free = (d) => d.total - d.used;
    const usedPct = (d) => Math.round((d.used / d.total) * 100);
    const roomy = (d) => usedPct(d) < 90;
    const freeAll = (s) => size(s.drives.reduce((a, d) => a + free(d), 0));

    // Heat is four tokens, one per word, so the colour and the word always change together.
    // One band rule drives both colour and word. With the maker's rated maximum (AMD Tjmax, NVIDIA max GPU temperature):
    // Hot within 5° of it (throttling begins), Warm within 20°, Cool under 50°, Normal otherwise. Unknown chips: 70° / 85°.
    const band = (t, max) => {
        if (t == null) return null;
        const [warm, hotAt] = max ? [max - 20, max - 5] : [70, 85];
        return t >= hotAt ? 3 : t >= warm ? 2 : t >= 50 ? 1 : 0;
    };
    const HEAT = ["var(--sys-cool)", "var(--sys-mild)", "var(--sys-warm)", "var(--sys-hot)"];
    const WORD = ["Cool", "Normal", "Warm", "Hot"];
    const heat = (t, max) => (t == null ? "var(--ink-muted)" : HEAT[band(t, max)]);
    const word = (t, max) => (t == null ? "No reading" : WORD[band(t, max)]);
    const deg = (t) => (t == null ? "—" : `${t}°`);
    const hot = (s) => [s.cpu, s.gpu].some((p) => band(p.temp, p.tmax) === 3);
    // words: false is Overview's chip (glyph + degrees, the band in colour); the word still reaches screen readers.
    const heatChip = (t, spec = "", { words = true, max } = {}) =>
        `<span class="heat${t == null ? " none" : ""}" style="--h:${heat(t, max)}"${spec ? ` data-spec="${spec}"` : ""} aria-label="${t == null ? "No temperature reading" : `${t} degrees, ${word(t, max)}`}">${icon("thermo", 13)}<b>${deg(t)}</b>${
            t == null ? `<i>${words ? "No reading · " : ""}<a role="button">Allow</a></i>` : words ? `<i>${word(t, max)}</i>` : ""
        }</span>`;

    // A 270° ring, open at the bottom, with a lit knob at the value.
    function ring(pct, sz, stroke, color = "var(--sys-work)") {
        const r = (sz - stroke) / 2 - 3;
        const c = sz / 2;
        const C = 2 * Math.PI * r;
        const a = ((135 + 2.7 * pct) * Math.PI) / 180;
        const [x, y] = [c + r * Math.cos(a), c + r * Math.sin(a)];
        return `<svg class="ring" width="${sz}" height="${sz}" viewBox="0 0 ${sz} ${sz}" aria-hidden="true">
            <circle cx="${c}" cy="${c}" r="${r}" fill="none" stroke="var(--track)" stroke-width="${stroke}" stroke-linecap="round" stroke-dasharray="${C * 0.75} ${C}" transform="rotate(135 ${c} ${c})"/>
            <circle cx="${c}" cy="${c}" r="${r}" fill="none" stroke="${color}" stroke-width="${stroke}" stroke-linecap="round" stroke-dasharray="${(C * 0.75 * pct) / 100} ${C}" transform="rotate(135 ${c} ${c})"/>
            <circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${stroke / 2 + 1.5}" fill="${color}" stroke="var(--glass-fallback)" stroke-width="2"/></svg>`;
    }
    const bar = (pct, cls = "") => `<span class="sbar ${cls}"><s style="width:${pct}%"></s></span>`;
    // Home's dial technique at stat size: no disc, the glyph sits in a soft glow of its own colour.
    const halo = (name, color = "var(--accent)", cls = "") => `<span class="halo ${cls}" style="--g:${color}">${icon(name, 20)}</span>`;

    // Deterministic history so every render of a draft matches.
    const history = (seed, n, end, swing = 14) =>
        Array.from({ length: n }, (_, i) => {
            const k = i / (n - 1);
            const v = end * (0.62 + 0.38 * k) + swing * Math.sin(i * 0.55 + seed) * (1 - k * 0.5) + (swing / 2) * Math.sin(i * 1.7 + seed * 2);
            return Math.max(2, Math.min(100, i === n - 1 ? end : v));
        });

    let gid = 0;
    function trace(points, w, h, { max = 100, color = "var(--sys-work)", grid = false, dot = true, labels = false } = {}) {
        const id = `sg${++gid}`;
        // Labelled charts keep a left gutter and top room so the 50 % / 100 % marks never touch the line.
        const [padL, padT] = labels ? [34, 10] : [3, 6];
        const xs = points.map((_, i) => (i / (points.length - 1)) * (w - padL - 3) + padL);
        const ys = points.map((v) => h - 4 - (v / max) * (h - 4 - padT));
        let d = `M${xs[0]} ${ys[0]}`;
        for (let i = 1; i < xs.length; i++) d += ` Q${xs[i - 1]} ${ys[i - 1]} ${((xs[i - 1] + xs[i]) / 2).toFixed(1)} ${((ys[i - 1] + ys[i]) / 2).toFixed(1)}`;
        d += ` L${xs.at(-1)} ${ys.at(-1)}`;
        const gy = (f) => (h - 4 - f * (h - 4 - padT)).toFixed(1);
        const lines = grid
            ? [0, 0.5, 1].map((f) => `<line x1="${padL}" x2="${w}" y1="${gy(f)}" y2="${gy(f)}" stroke="var(--track)" stroke-dasharray="2 4"/>`).join("") +
              (labels ? [0.5, 1].map((f) => `<text x="0" y="${+gy(f) + 3.5}" fill="var(--ink-muted)" font-size="10" font-family="var(--font-display)">${f * max}%</text>`).join("") : "")
            : "";
        return `<svg class="trace" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" aria-hidden="true">
            <defs><linearGradient id="${id}" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="${color}" stop-opacity=".26"/><stop offset="1" stop-color="${color}" stop-opacity="0"/></linearGradient></defs>
            ${lines}<path d="${d} L${xs.at(-1)} ${h} L${xs[0]} ${h}Z" fill="url(#${id})"/>
            <path d="${d}" fill="none" stroke="${color}" stroke-width="1.8" stroke-linecap="round"/>
            ${dot ? `<circle cx="${xs.at(-1)}" cy="${ys.at(-1)}" r="3.2" fill="${color}" stroke="var(--glass-fallback)" stroke-width="1.6"/>` : ""}</svg>`;
    }

    const drive = (d, { on = false, cls = "card", spec = "" } = {}) =>
        `<div class="drive ${cls}${on ? " on" : ""}"${spec ? ` data-spec="${spec}"` : ""}>
            <div class="d-top">${icon("drive", 15)}<b>${d.l}</b><span class="n">${d.name}</span><span class="k">${d.kind}</span>${on ? icon("chevron", 14) : ""}</div>
            ${bar(usedPct(d), roomy(d) ? "" : "full")}
            <div class="d-bot">${roomy(d) ? `${size(free(d))} free` : `<span class="full-word">Almost full · ${size(free(d))} left</span>`}<span class="of">of ${size(d.total)}</span></div></div>`;

    // Windows' own three power modes, one tap from the numbers they change.
    const MODES = [
        ["Best power efficiency", "Quieter and cooler"],
        ["Balanced", "Windows default"],
        ["Best performance", "Faster, runs warmer"],
    ];
    const power = (on = "Balanced", open = false) =>
        `<span class="power" data-spec="Utility · Power mode"><span class="s-btn" aria-haspopup="menu" aria-expanded="${open}" aria-label="Power mode, ${on}">${icon("bolt", 14)}${on}${kitIcon("down", 13)}</span>${
            open
                ? `<div class="menu" role="menu" data-spec="Windows power modes">${MODES.map(
                      ([n, d]) => `<div class="row${n === on ? " on" : ""}" role="menuitemradio" aria-checked="${n === on}"><div><div>${n}</div><div class="s">${d}</div></div>${n === on ? `<span class="check">${kitIcon("check", 16)}</span>` : ""}</div>`,
                  ).join("")}</div>`
                : ""
        }</span>`;
    // Round 1 (archived) still calls these; 04 uses power() instead.
    const live = () => `<span class="live"><i></i>Live</span>`;
    const allow = `<span class="s-btn">${icon("lock", 14)}Allow</span>`;
    const taskManager = (label = true) =>
        `<span class="s-btn${label ? "" : " round"}" aria-label="Open Task Manager" data-spec="Out to Task Manager">${icon("out", 14)}${label ? "Task Manager" : ""}</span>`;

    window.Sys = { icon, corners, head, SCENES, size, free, usedPct, roomy, freeAll, heat, word, band, deg, hot, heatChip, ring, bar, halo, history, trace, drive, power, live, allow, taskManager };
})();
