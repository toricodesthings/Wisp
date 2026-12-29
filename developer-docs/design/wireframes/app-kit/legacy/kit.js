// Shared wireframe kit: wallpaper, the real eye rig, icons, captions and auto redlines.
(function () {
    const Q = new URLSearchParams(location.search);
    const theme = Q.get("theme") || "dark";
    const page = Q.get("page") || "home";
    const spec = Q.has("spec");
    const tint = Q.get("tint") || "lantern";
    document.documentElement.dataset.theme = theme;
    // Mirrors the app's matched accent (accent.ts); shortcut: skips its contrast walk, fine for Lantern-like tints, port it if a tint reads too faint.
    if (tint !== "lantern") {
        const t = window.WispRig.TINTS[tint][theme === "day" ? "day" : "dark"];
        const css = document.documentElement.style;
        css.setProperty("--accent", theme === "day" ? t.irisMid : t.glow);
        css.setProperty("--glass-glow", `color-mix(in oklab, ${t.glow} ${theme === "day" ? 14 : 12}%, transparent)`);
    }

    const P = {
        home: '<path d="M4.5 11 12 5l7.5 6v7.5a1.5 1.5 0 0 1-1.5 1.5h-3.5v-5h-5v5H6a1.5 1.5 0 0 1-1.5-1.5z"/>',
        clock: '<circle cx="12" cy="12" r="8"/><path d="M12 8v4l2.6 1.6"/>',
        sliders:
            '<path d="M4.5 8h8M17.5 8h2M4.5 16h2M11.5 16h8"/><circle cx="15" cy="8" r="2.2"/><circle cx="9" cy="16" r="2.2"/>',
        rain: '<path d="M7.5 15a3.8 3.8 0 1 1 .9-7.5A5 5 0 0 1 17.6 9a3 3 0 0 1-.6 6z"/><path d="m9 18-.8 1.6M12.5 18l-.8 1.6M16 18l-.8 1.6"/>',
        sun: '<circle cx="12" cy="12" r="3.6"/><path d="M12 4v1.6M12 18.4V20M4 12h1.6M18.4 12H20M6.3 6.3l1.1 1.1M16.6 16.6l1.1 1.1M6.3 17.7l1.1-1.1M16.6 7.4l1.1-1.1"/>',
        calendar: '<rect x="4.5" y="6" width="15" height="13.5" rx="3"/><path d="M4.5 10.5h15M9 4v3.5M15 4v3.5"/>',
        music: '<path d="M9.5 17.5V6.5l9-2v11"/><circle cx="7.5" cy="17.5" r="2"/><circle cx="16.5" cy="15.5" r="2"/>',
        timer: '<circle cx="12" cy="13" r="7"/><path d="M12 13V9.5M10 3.5h4M18 6.5l1.2-1.2"/>',
        stopwatch: '<circle cx="12" cy="13.5" r="6.5"/><path d="m12 13.5 2.8-2.4M12 4v3M10.5 4h3"/>',
        play: '<path d="M8.5 6.5v11l9-5.5z" fill="currentColor"/>',
        pause: '<path d="M9 6.5v11M15 6.5v11" stroke-width="2.6"/>',
        plus: '<path d="M12 6.5v11M6.5 12h11"/>',
        reset: '<path d="M6.5 12a5.5 5.5 0 1 0 1.8-4.1"/><path d="M6.5 5.5v3h3"/>',
        flag: '<path d="M7 20V5M7 5.5h9l-1.8 3.2L16 12H7"/>',
        moon: '<path d="M17.5 14.5A6.5 6.5 0 0 1 9.5 6.5a6.5 6.5 0 1 0 8 8z"/>',
        pin: '<path d="M12 20s-5.5-5.2-5.5-9.5a5.5 5.5 0 0 1 11 0C17.5 14.8 12 20 12 20z"/><circle cx="12" cy="10.5" r="2"/>',
        chevron: '<path d="m10 7 5 5-5 5"/>',
        down: '<path d="m7 10 5 5 5-5"/>',
        check: '<path d="m6 12.5 4 4 8-9"/>',
        speaker: '<path d="M5 9.5h3l4-3.5v12l-4-3.5H5z"/><path d="M15.5 9.5a3.5 3.5 0 0 1 0 5M18 7a7 7 0 0 1 0 10"/>',
        headphones: '<path d="M5 15v-3a7 7 0 0 1 14 0v3"/><rect x="4" y="14" width="4" height="6" rx="1.5"/><rect x="16" y="14" width="4" height="6" rx="1.5"/>',
        monitor: '<rect x="3.5" y="5" width="17" height="11" rx="2"/><path d="M9 19.5h6M12 16v3.5"/>',
        next: '<path d="M7 6.5v11l7.5-5.5zM16.5 6.5v11" />',
        cloud: '<path d="M7.5 17.5a3.8 3.8 0 1 1 .9-7.5A5 5 0 0 1 18 11.5a3 3 0 0 1-.5 6z"/>',
        partly: '<path d="M9.5 3.8v1.4M4 9.3h1.4M5.6 5.4l1 1M13.4 5.4l-1 1"/><path d="M6.6 11.4a3.2 3.2 0 0 1 5.8-2.6"/><path d="M9 19.5a3.5 3.5 0 1 1 .8-6.9 4.6 4.6 0 0 1 8.6.9 3 3 0 0 1-.4 6z"/>',
        snow: '<path d="M7.5 14a3.8 3.8 0 1 1 .9-7.5A5 5 0 0 1 17.6 8a3 3 0 0 1-.6 6z"/><path d="M9 17.5h.01M12.5 19h.01M16 17.5h.01M10.5 20.8h.01M14.5 20.8h.01" stroke-width="2.4"/>',
        drop: '<path d="M12 4.5s5.5 6 5.5 9.8a5.5 5.5 0 0 1-11 0C6.5 10.5 12 4.5 12 4.5z"/>',
        wind: '<path d="M4 9.5h10a2.5 2.5 0 1 0-2.5-2.5M4 14h13.5a2.5 2.5 0 1 1-2.5 2.5"/>',
        thermo: '<path d="M10 14.5V6a2 2 0 0 1 4 0v8.5a3.5 3.5 0 1 1-4 0z"/><path d="M12 10v6"/>',
        sunset: '<path d="M7.5 15.5a4.5 4.5 0 0 1 9 0M4 15.5h16M7 19h10M12 4v4M9.8 6.2 12 8l2.2-1.8"/>',
        sunrise: '<path d="M7.5 15.5a4.5 4.5 0 0 1 9 0M4 15.5h16M7 19h10M12 8V4M9.8 5.8 12 4l2.2 1.8"/>',
        cog: '<path d="M12.22 2h-.44a2 2 0 0 0-2 2v.18a2 2 0 0 1-1 1.73l-.43.25a2 2 0 0 1-2 0l-.15-.08a2 2 0 0 0-2.73.73l-.22.38a2 2 0 0 0 .73 2.73l.15.1a2 2 0 0 1 1 1.72v.51a2 2 0 0 1-1 1.74l-.15.09a2 2 0 0 0-.73 2.73l.22.38a2 2 0 0 0 2.73.73l.15-.08a2 2 0 0 1 2 0l.43.25a2 2 0 0 1 1 1.73V20a2 2 0 0 0 2 2h.44a2 2 0 0 0 2-2v-.18a2 2 0 0 1 1-1.73l.43-.25a2 2 0 0 1 2 0l.15.08a2 2 0 0 0 2.73-.73l.22-.39a2 2 0 0 0-.73-2.73l-.15-.08a2 2 0 0 1-1-1.74v-.5a2 2 0 0 1 1-1.74l.15-.09a2 2 0 0 0 .73-2.73l-.22-.38a2 2 0 0 0-2.73-.73l-.15.08a2 2 0 0 1-2 0l-.43-.25a2 2 0 0 1-1-1.73V4a2 2 0 0 0-2-2z"/><circle cx="12" cy="12" r="3"/>',
        more: '<circle cx="6" cy="12" r="1.25" fill="currentColor" stroke="none"/><circle cx="12" cy="12" r="1.25" fill="currentColor" stroke="none"/><circle cx="18" cy="12" r="1.25" fill="currentColor" stroke="none"/>',
        finance: '<path d="M4 16.5 9.2 11.3 12.8 14.8 19.5 7.5"/><path d="M15.5 7.5h4v4"/>',
        system: '<rect x="7" y="7" width="10" height="10" rx="2"/><path d="M10 4v3M14 4v3M10 17v3M14 17v3M4 10h3M4 14h3M17 10h3M17 14h3"/>',
        note: '<path d="M6 4.5h12A1.5 1.5 0 0 1 19.5 6v8l-5.5 5.5H6A1.5 1.5 0 0 1 4.5 18V6A1.5 1.5 0 0 1 6 4.5z"/><path d="M19.5 14H15a1 1 0 0 0-1 1v4.5"/>',
        star: '<path d="M12 4 Q12 12 20 12 Q12 12 12 20 Q12 12 4 12 Q12 12 12 4Z" fill="currentColor" stroke="none"/>',
    };
    const icon = (name, size = 18) =>
        `<svg class="icon" width="${size}" height="${size}" viewBox="0 0 24 24" aria-hidden="true">${P[name]}</svg>`;

    let uid = 0;
    // Each pose is an emotion preset from rig.js plus optional overrides; `h` is the rendered height in CSS px.
    function wisp(pose, h, extra = {}) {
        const R = window.WispRig;
        const base = typeof pose === "string" ? R.EMOTIONS[pose].params : pose;
        const params = Object.assign({}, base, extra);
        const lod = (h * 24) / 62 <= 16 ? "rest" : "full";
        const svg = R.render(params, { mode: theme === "day" ? "day" : "dark", tint, lod, id: `w${++uid}`, ambient: "still" });
        return `<div class="wisp-slot" style="height:${h}px">${svg}</div>`;
    }
    // Rest LOD lifts the face so the brow-to-lid box centres in the pill.
    const restLift = (h) => ((-4.8 - (-38 + 31)) * h) / 62;

    const hills = () => `<svg class="hills" viewBox="0 0 1280 220" preserveAspectRatio="none" aria-hidden="true">
        <path d="M0 120 C180 70 320 90 460 110 S760 60 900 80 1160 120 1280 90 V220 H0Z" fill="var(--hill-a)" opacity=".85"/>
        <path d="M0 170 C220 120 420 150 600 160 S980 120 1280 150 V220 H0Z" fill="var(--hill-b)"/></svg>`;

    function caption(title, lines) {
        return `<div class="caption"><b>${title}</b>${lines.map((l) => `<div class="m">${l}</div>`).join("")}</div>`;
    }

    function redlines() {
        const desk = document.querySelector(".desk").getBoundingClientRect();
        for (const el of document.querySelectorAll("[data-spec]")) {
            const r = el.getBoundingClientRect();
            const box = document.createElement("div");
            box.className = "spec-box";
            Object.assign(box.style, {
                left: `${r.left - desk.left}px`,
                top: `${r.top - desk.top}px`,
                width: `${r.width}px`,
                height: `${r.height}px`,
            });
            const label = el.dataset.spec.replace("{w}", Math.round(r.width)).replace("{h}", Math.round(r.height));
            box.innerHTML = `<span class="spec-tag">${label}</span>`;
            if (el.dataset.specTag === "below" || r.top - desk.top < 18) box.firstElementChild.style.top = `${r.height + 3}px`;
            document.querySelector(".desk").append(box);
        }
    }

    function legend(pos, blocks) {
        const style = Object.entries(pos)
            .map(([k, v]) => `${k}:${v}px`)
            .join(";");
        return `<div class="legend" style="${style}">${blocks
            .map(
                ([h, rows]) =>
                    `<h4>${h}</h4><table>${rows.map(([a, b]) => `<tr><td>${a}</td><td>${b}</td></tr>`).join("")}</table>`,
            )
            .join('<div style="height:10px"></div>')}</div>`;
    }

    // pages[page]() returns { island, caption?, legend?, scene? }; a scene replaces the single desk view.
    async function mount(pages) {
        const view = pages[page]();
        const desk = document.createElement("div");
        desk.className = "desk";
        desk.innerHTML = view.scene
            ? view.scene
            : `<div class="stars"></div>${hills()}<div class="island">${view.island}</div>${
                  spec ? view.legend || "" : view.caption || ""
              }`;
        document.body.append(desk);
        await document.fonts.ready;
        if (view.after) view.after();
        if (spec) redlines();
        document.title = "ready";
    }

    // The output-device picker shared by both layouts; `menuStyle` places the menu above it.
    const DEVICES = [
        ["headphones", "Headphones", "Bluetooth"],
        ["speaker", "Speakers", "Realtek Audio"],
        ["monitor", "Monitor", "DELL U2723 · HDMI"],
    ];
    const device = (open, menuStyle = "") =>
        `<span class="pill control device" aria-haspopup="menu" aria-expanded="${open}" data-spec="Output · tap to change"><span class="orb" style="width:32px;height:32px">${icon("headphones", 16)}</span><span><span class="name">Headphones</span><span class="what">Output</span></span>${icon("down", 14)}</span>${
            open
                ? `<div class="menu float" role="menu" style="${menuStyle}" data-spec="Devices">${DEVICES.map(
                      ([i, n, d], k) =>
                          `<div class="row${k === 0 ? " on" : ""}" role="menuitemradio" aria-checked="${k === 0}">${icon(i, 16)}<div><div>${n}</div><div class="s" style="font-size:11.5px">${d}</div></div>${k === 0 ? `<span class="check">${icon("check", 16)}</span>` : ""}</div>`,
                  ).join("")}</div>`
                : ""
        }`;

    window.Kit = { icon, wisp, restLift, hills, caption, legend, mount, device, theme, page, spec };
})();
