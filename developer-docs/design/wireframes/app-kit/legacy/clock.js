// Clock drafts: sample moment (Toronto, Friday 27 November, 2:32:18 pm), the analog face, controls and the tool switcher.
(function () {
    const { icon, theme } = Kit;

    const NOW = { h: 14, m: 32, s: 18 };
    const HOURS = NOW.h + NOW.m / 60 + NOW.s / 3600;
    const SUNRISE = 7.2;
    const SUNSET = 16 + 44 / 60;
    const DATE = "Friday 27 November · Toronto";
    // Timer: 25 min, started 2:26:00, so 18:42 left at 2:32:18.
    const TIMER = { total: 25 * 60, left: 18 * 60 + 42 };
    // Stopwatch: three laps done, lap 4 running.
    const LAPS = [62.41, 58.12, 65.9];
    const LAP = 41.2;
    const ELAPSED = LAPS.reduce((a, b) => a + b, 0) + LAP;
    const BEST = Math.min(...LAPS);

    const pad = (n) => String(n).padStart(2, "0");
    // [figure, suffix]; 24 h drops the suffix and pads the hour.
    const hm = (h, m, h24 = false) => (h24 ? [`${pad(h)}:${pad(m)}`, ""] : [`${((h + 11) % 12) + 1}:${pad(m)}`, h < 12 ? "am" : "pm"]);
    const sw = (sec) => [`${Math.floor(sec / 60)}:${pad(Math.floor(sec % 60))}`, `.${pad(Math.round((sec % 1) * 100) % 100)}`];
    const swText = (sec) => sw(sec).join("");
    const ground = theme === "day" ? "#fffaf3" : "#0b1426";

    // A small lantern: bloom, accent ring, ground-coloured core (the weather chart's "now").
    const lantern = (cx, cy, r = 5.2) =>
        `<circle cx="${cx}" cy="${cy}" r="${r * 2.6}" fill="var(--accent)" opacity=".34" filter="url(#bloom)"/><circle cx="${cx}" cy="${cy}" r="${r}" fill="var(--accent)"/><circle cx="${cx}" cy="${cy}" r="${r * 0.46}" fill="${ground}"/>`;
    const bloom = `<filter id="bloom" x="-80%" y="-80%" width="260%" height="260%"><feGaussianBlur stdDeviation="3.5"/></filter>`;

    const polar = (deg, r) => {
        const a = ((deg - 90) * Math.PI) / 180;
        return [+(r * Math.cos(a)).toFixed(2), +(r * Math.sin(a)).toFixed(2)];
    };
    const hand = (deg, len, tail, w, color, cls = "") => {
        const [x1, y1] = polar(deg + 180, tail);
        const [x2, y2] = polar(deg, len);
        return `<line class="${cls}" x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${color}" stroke-width="${w}" stroke-linecap="round"/>`;
    };
    // The twelve is a small four-point star: the one fantasy mark on an otherwise quiet face.
    const star = (cx, cy, r) => `<path d="M${cx} ${cy - r}Q${cx} ${cy} ${cx + r} ${cy}Q${cx} ${cy} ${cx} ${cy + r}Q${cx} ${cy} ${cx - r} ${cy}Q${cx} ${cy} ${cx} ${cy - r}Z" fill="var(--accent)"/>`;

    // Analog face in a 200-unit box. `disc` paints the glass behind it; `ticks` 12 (hours) or 60 (minutes/seconds).
    function face({ size = 120, h = NOW.h, m = NOW.m, s = NOW.s, disc = true, seconds = true, numerals = false, spec = "" } = {}) {
        const marks = Array.from({ length: 60 }, (_, i) => {
            if (i === 0) return star(...polar(0, 80), 6.5);
            const major = i % 5 === 0;
            if (!major) return `<circle cx="${polar(i * 6, 84)[0]}" cy="${polar(i * 6, 84)[1]}" r=".9" fill="var(--ink-muted)" opacity=".55"/>`;
            const [x, y] = polar(i * 6, 80);
            return `<circle cx="${x}" cy="${y}" r="${i % 15 === 0 ? 3 : 2.1}" fill="var(--ink-soft)"/>`;
        }).join("");
        const nums = numerals
            ? [3, 6, 9].map((n) => `<text x="${polar(n * 30, 62)[0]}" y="${polar(n * 30, 62)[1] + 5}" text-anchor="middle" class="num-face">${n}</text>`).join("")
            : "";
        const hd = (h % 12) * 30 + m * 0.5;
        const md = m * 6 + s * 0.1;
        const sd = s * 6;
        return `<svg class="face" width="${size}" height="${size}" viewBox="-100 -100 200 200" aria-label="2:32 pm"${spec ? ` data-spec="${spec}"` : ""}>
            <defs>${bloom}<radialGradient id="disc" cx=".5" cy=".3" r=".8"><stop offset="0" stop-color="var(--ink)" stop-opacity=".1"/><stop offset="1" stop-color="var(--ink)" stop-opacity=".03"/></radialGradient></defs>
            ${disc ? `<circle r="96" fill="url(#disc)"/><circle r="95.5" fill="none" stroke="var(--glass-rim)" stroke-opacity=".7"/>` : ""}
            ${marks}${nums}
            ${hand(hd, 44, 8, 6, "var(--ink)")}
            ${hand(md, 70, 10, 3.6, "var(--ink)")}
            ${seconds ? hand(sd, 76, 18, 1.6, "var(--accent)") : ""}
            <circle r="5.5" fill="var(--accent)"/><circle r="2.2" fill="${ground}"/>
        </svg>`;
    }

    const lit = (ic, label, h = 40) =>
        `<span class="pill lit btn" style="height:${h}px;${label ? "padding:0 20px 0 16px" : `width:${h}px`}">${icon(ic, label ? 15 : 18)}${label}</span>`;
    const ctl = (inner, h = 40, { aria = "", off = false, wide = false } = {}) =>
        `<span class="pill control btn${off ? " off" : ""}" style="height:${h}px;${wide ? "padding:0 14px" : `width:${h}px`}"${aria ? ` aria-label="${aria}"` : ""}>${inner}</span>`;

    const chips = (on = 25) => `<span class="chips">${[5, 15, 25].map((n) => `<span class="pill control chipbtn${n === on ? " on" : ""}">${n} min</span>`).join("")}</span>`;
    const undo = (what) => `<span class="undo">${what} reset · <b>Undo</b></span>`;

    // The second nav: same Segmented as today; a running tool keeps a small lantern dot while you're elsewhere.
    const tools = (on, running = ["Timer", "Stopwatch"]) =>
        `<div class="tools" data-spec="Clock tools · Segmented md"><span class="seg">${[
            ["clock", "Clock"],
            ["timer", "Timer"],
            ["stopwatch", "Stopwatch"],
        ]
            .map(([i, l]) => `<span class="${l === on ? "on" : ""}">${icon(i, 15)}${l}${running.includes(l) && l !== on ? '<i class="run" aria-label="running"></i>' : ""}</span>`)
            .join("")}</span></div>`;

    window.Clock = { NOW, HOURS, SUNRISE, SUNSET, DATE, TIMER, LAPS, LAP, ELAPSED, BEST, hm, sw, swText, pad, lantern, bloom, polar, face, lit, ctl, chips, undo, tools, ground };
})();
