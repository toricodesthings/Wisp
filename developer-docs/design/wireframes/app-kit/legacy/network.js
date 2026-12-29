// Shared Network-tab kit: the 04 shell with five tabs, one sample connection in every state, and the shared marks
// (mirrored download/upload trace, three-phase test bar, signal bars) so the three drafts compare 1:1.
(function () {
    const { icon: kitIcon, wisp } = Kit;
    const { icon: sysIcon, corners, power, taskManager, history } = Sys;

    const EXTRA = {
        wifi: '<path d="M4 9.5a12 12 0 0 1 16 0M6.8 12.6a8 8 0 0 1 10.4 0M9.6 15.6a4 4 0 0 1 4.8 0"/><path d="M12 18.6h.01" stroke-width="2.4"/>',
        down: '<path d="M12 5v13M7 13l5 5 5-5"/>',
        up: '<path d="M12 19V6M7 11l5-5 5 5"/>',
        globe: '<circle cx="12" cy="12" r="7.5"/><path d="M4.5 12h15M12 4.5c2.2 2.3 3.2 4.8 3.2 7.5s-1 5.2-3.2 7.5c-2.2-2.3-3.2-4.8-3.2-7.5s1-5.2 3.2-7.5z"/>',
        router: '<rect x="4" y="12.5" width="16" height="6" rx="2"/><path d="M8 15.5h.01M11 15.5h.01" stroke-width="2.2"/><path d="M15.5 12.5V9M9 7.5a5 5 0 0 1 7 0"/>',
        pc: '<rect x="3.5" y="5" width="17" height="11" rx="2"/><path d="M9 19.5h6M12 16v3.5"/>',
        speed: '<path d="M4.5 16.5a7.5 7.5 0 1 1 15 0"/><path d="m12 16.5 4-5"/><path d="M12 16.5h.01" stroke-width="2.6"/>',
        back: '<path d="m14 7-5 5 5 5"/>',
        settings: '<path d="M4.5 7.5h8M17.5 7.5h2M4.5 16.5h2M11.5 16.5h8"/><circle cx="15" cy="7.5" r="2.2"/><circle cx="9" cy="16.5" r="2.2"/>',
    };
    const icon = (n, s = 16) => (EXTRA[n] ? `<svg class="icon" width="${s}" height="${s}" viewBox="0 0 24 24" aria-hidden="true">${EXTRA[n]}</svg>` : sysIcon(n, s));

    const TABS = [
        ["over", null, "Overview"],
        ["cpu", "system", "CPU"],
        ["gpu", "gpu", "GPU"],
        ["mem", "memory", "Memory"],
        ["net", "wifi", "Network"],
    ];
    // The Network tab's icon follows the connection: Wi-Fi arcs, or the wired mark on Ethernet.
    const tabs = (on = "net", netIcon = "wifi") =>
        `<span class="seg" data-spec="Tabs · Network is fifth">${TABS.map(([k, i, l]) => `<span class="${k === on ? "on" : ""}">${i ? icon(k === "net" ? netIcon : i, 15) : ""}${l}</span>`).join("")}</span>`;
    const shelf = (pose, stage, gaze = { gazeY: 0.7 }, netIcon = "wifi") =>
        `<div class="shelf glass">${corners()}<div class="sys-top"><div data-spec="Wisp · {h}px">${wisp(pose, 64, gaze)}</div></div>
            <div class="stage net">${stage}</div><div class="s-dock">${power()}${tabs("net", netIcon)}${taskManager(false)}</div></div>`;

    // One home connection, every state the tab must handle.
    const BASE = {
        kind: "wifi",
        name: "Lantern Home",
        band: "5 GHz",
        signal: 4,
        link: 1201,
        router: 2,
        internet: 14,
        down: 3.2,
        up: 0.4,
        last: { down: 487, up: 41.8, ping: 13, jitter: 2, ago: "2 h ago", where: "Cloudflare · Toronto" },
    };
    const SCENES = {
        calm: BASE,
        busy: { ...BASE, down: 412, up: 2.1 },
        testing: { ...BASE, test: { phase: 1, live: 463, progress: 0.62 } },
        result: { ...BASE, test: { done: true }, last: { ...BASE.last, ago: "Just now" } },
        nointernet: { ...BASE, internet: null, down: 0, up: 0 },
        ethernet: { ...BASE, kind: "ethernet", name: "Ethernet", band: null, signal: null, link: 2500, router: 1, internet: 11 },
    };

    const mbps = (v) => (v === 0 ? "0" : v >= 1000 ? `${(v / 1000).toFixed(1)}` : v >= 10 ? `${Math.round(v)}` : v.toFixed(1));
    const unit = (v) => (v >= 1000 ? "Gb/s" : "Mb/s");
    const rate = (v) => `${mbps(v)} ${unit(v)}`;

    // Signal as four rising bars, the lit count also given in words for screen readers.
    const bars = (n) =>
        n == null
            ? ""
            : `<span class="sig" role="img" aria-label="Signal ${n} of 4">${[1, 2, 3, 4].map((i) => `<i class="${i <= n ? "on" : ""}" style="height:${3 + i * 2.5}px"></i>`).join("")}</span>`;

    // Download above the axis in the accent, upload mirrored below in ink: Music's Silk Wave grammar, one minute wide.
    let gid = 0;
    function twin(down, up, w, h, { labels = true } = {}) {
        const id = `tw${++gid}`;
        const mid = h / 2;
        // Each half has its own scale and says its own peak, so a quiet upload stays readable beside a busy download.
        const [dMax, uMax] = [Math.max(...down, 0.1) * 1.15, Math.max(...up, 0.1) * 1.15];
        const pts = (arr, dir) => arr.map((v, i) => [(i / (arr.length - 1)) * (w - 4) + 2, mid - dir * (v / (dir > 0 ? dMax : uMax)) * (mid - 18)]);
        const path = (p) => p.reduce((d, [x, y], i) => (i ? `${d} Q${p[i - 1][0]} ${p[i - 1][1]} ${((p[i - 1][0] + x) / 2).toFixed(1)} ${((p[i - 1][1] + y) / 2).toFixed(1)}` : `M${x} ${y}`), "") + ` L${p.at(-1)[0]} ${p.at(-1)[1]}`;
        const [d, u] = [pts(down, 1), pts(up, -1)];
        return `<svg class="twin" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" aria-hidden="true">
            <defs><linearGradient id="${id}d" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="var(--accent)" stop-opacity=".3"/><stop offset="1" stop-color="var(--accent)" stop-opacity="0"/></linearGradient>
            <linearGradient id="${id}u" x1="0" x2="0" y1="1" y2="0"><stop offset="0" stop-color="var(--sys-room)" stop-opacity=".3"/><stop offset="1" stop-color="var(--sys-room)" stop-opacity="0"/></linearGradient></defs>
            <line x1="0" x2="${w}" y1="${mid}" y2="${mid}" stroke="var(--track)"/>
            <path d="${path(d)} L${d.at(-1)[0]} ${mid} L${d[0][0]} ${mid}Z" fill="url(#${id}d)"/><path d="${path(d)}" fill="none" stroke="var(--accent)" stroke-width="1.8" stroke-linecap="round"/>
            <path d="${path(u)} L${u.at(-1)[0]} ${mid} L${u[0][0]} ${mid}Z" fill="url(#${id}u)"/><path d="${path(u)}" fill="none" stroke="var(--sys-room)" stroke-width="1.6" stroke-linecap="round"/>
            <circle cx="${d.at(-1)[0]}" cy="${d.at(-1)[1]}" r="3.2" fill="var(--accent)" stroke="var(--glass-fallback)" stroke-width="1.6"/>
            ${labels ? `<text x="2" y="10" class="tl">↓ Download · peak ${rate(Math.max(...down))}</text><text x="2" y="${h - 2}" class="tl">↑ Upload · peak ${rate(Math.max(...up))}</text>` : ""}</svg>`;
    }
    const series = (s) => {
        const n = 40;
        // history() ends exactly on its target, so scaling 60 → the live rate puts the last sample on today's figure.
        // Offline: draw the minute as it was, then the drop to nothing where the internet went away.
        const [rd, ru] = s.internet == null ? [SCENES.calm.down, SCENES.calm.up] : [s.down, s.up];
        const down = history(3, n, 60, 26).map((v) => (v / 60) * rd);
        const up = history(8, n, 60, 26).map((v) => (v / 60) * ru);
        return s.internet == null ? [down.map((v, i) => (i < 26 ? v : 0)), up.map((v, i) => (i < 26 ? v : 0))] : [down, up];
    };

    // Ping → Download → Upload as three segments that fill in turn, like the Pomodoro chain.
    const PHASES = ["Ping", "Download", "Upload"];
    const phaseBar = (phase, progress) =>
        `<div class="phases" data-spec="Test · ping, download, upload">${PHASES.map(
            (p, i) => `<span class="${i < phase ? "done" : i === phase ? "now" : ""}"><s style="width:${i < phase ? 100 : i === phase ? progress * 100 : 0}%"></s><em>${p}</em></span>`,
        ).join("")}</div>`;

    const settingsBtn = `<span class="s-btn" data-spec="One next step">${icon("settings", 14)}Network settings</span>`;
    const testBtn = (label = "Test speed", lit = false) => `<span class="pill ${lit ? "lit" : "control"} test-btn" data-spec="Speed test · only on tap">${icon("speed", 15)}${label}</span>`;

    window.Net = { icon, tabs, shelf, SCENES, mbps, unit, rate, bars, twin, series, phaseBar, PHASES, settingsBtn, testBtn };
})();
