// Skyline weather pieces shared by the round-2 drafts: colour glyphs, the week's thermal ramp, the header and the 24 h chart.
(function () {
    const { icon, theme } = Kit;
    const { anchor, core, widget, corners, deg } = Shell;
    const { now, days, temps, rain, codes } = Sample;

    const rays = (cx, cy, r1, r2, n = 8) =>
        Array.from({ length: n }, (_, k) => {
            const a = (k * 2 * Math.PI) / n;
            const p = (r) => `${(cx + r * Math.cos(a)).toFixed(2)} ${(cy + r * Math.sin(a)).toFixed(2)}`;
            return `M${p(r1)}L${p(r2)}`;
        }).join("");
    const flake = (x, y, r) => {
        const dx = (r * 0.866).toFixed(2);
        return `M${x} ${y - r}v${2 * r}M${x - dx} ${y - r / 2}l${2 * dx} ${r}M${x - dx} ${y + r / 2}l${2 * dx} ${-r}`;
    };
    const CLOUD = "M7.5 17.5a4 4 0 1 1 .9-7.9A5.2 5.2 0 0 1 18 11a3.3 3.3 0 0 1-.5 6.5z";
    const CLOUD_HI = "M7.5 15a3.8 3.8 0 1 1 .9-7.5A5 5 0 0 1 17.6 9a3 3 0 0 1-.6 6z";
    const PUFF = "M9 19.5a3.5 3.5 0 1 1 .8-6.9 4.6 4.6 0 0 1 8.6.9 3 3 0 0 1-.4 6z";
    // `{i}` becomes a per-instance id, so every glyph's gradients and masks stay its own.
    const fade = (id, top, low) => `<linearGradient id="${id}" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="var(${top})"/><stop offset="1" stop-color="var(${low})"/></linearGradient>`;
    const SUN = `${fade("{i}s", "--wx-sun-top", "--wx-sun-low")}<radialGradient id="{i}a"><stop offset=".4" stop-color="var(--wx-sun)" stop-opacity=".3"/><stop offset="1" stop-color="var(--wx-sun)" stop-opacity="0"/></radialGradient>`;
    // A front shape cuts a real gap out of whatever sits behind it: no outline colour to clash with the surface.
    const cut = (d) => `<mask id="{i}m" maskUnits="userSpaceOnUse" x="0" y="0" width="24" height="24"><rect width="24" height="24" fill="white"/><path d="${d}" fill="black" stroke="black" stroke-width="2.6"/></mask>`;
    const horizon = (arrow) =>
        `<path d="M7.5 15.5a4.5 4.5 0 0 1 9 0z" fill="var(--wx-sun)"/><path d="M4 15.5h16M7.5 19h9" stroke="var(--ink-soft)" stroke-width="1.6" fill="none"/><path d="${arrow}" stroke="var(--ink-soft)" stroke-width="2.1" fill="none"/>`;
    // Each condition keeps its own silhouette, so colour is never the only difference.
    const G = {
        sun: `<defs>${SUN}</defs><circle cx="12" cy="12" r="10" fill="url(#{i}a)"/><path d="${rays(12, 12, 6.7, 8.6)}" stroke="var(--wx-ray)" stroke-width="1.7" fill="none"/><circle cx="12" cy="12" r="4.4" fill="url(#{i}s)"/>`,
        moon: `<path d="M17.5 14.5A6.5 6.5 0 0 1 9.5 6.5a6.5 6.5 0 1 0 8 8z" fill="var(--wx-moon)"/>`,
        cloud: `<defs>${fade("{i}c", "--wx-cloud", "--wx-cloud-belly")}${cut(CLOUD)}</defs><g transform="translate(-.96 -.96) scale(1.08)"><g mask="url(#{i}m)"><path d="${CLOUD}" transform="translate(6 -2.6) scale(.78)" fill="var(--wx-cloud-back)"/></g><path d="${CLOUD}" fill="url(#{i}c)"/></g>`,
        partly: `<defs>${SUN}${fade("{i}c", "--wx-cloud", "--wx-cloud-belly")}${cut(PUFF)}</defs><g mask="url(#{i}m)"><circle cx="9.3" cy="9.2" r="7.5" fill="url(#{i}a)"/><path d="${rays(9.3, 9.2, 5.2, 6.7)}" stroke="var(--wx-ray)" stroke-width="1.5" fill="none"/><circle cx="9.3" cy="9.2" r="3.4" fill="url(#{i}s)"/></g><path d="${PUFF}" fill="url(#{i}c)"/>`,
        rain: `<defs>${fade("{i}c", "--wx-wet", "--wx-wet-belly")}</defs><path d="${CLOUD_HI}" fill="url(#{i}c)"/><path d="m9 17.6-1 2.3M12.5 17.6l-1 2.3M16 17.6l-1 2.3" stroke="var(--wx-rain)" stroke-width="1.9" fill="none"/>`,
        snow: `<defs>${fade("{i}c", "--wx-wet", "--wx-wet-belly")}</defs><path d="${CLOUD_HI}" fill="url(#{i}c)"/><path d="${flake(8.4, 19.6, 2.6)}${flake(15.6, 19.6, 2.6)}" stroke="var(--wx-snow)" stroke-width="1.5" fill="none"/>`,
        flake: `<path d="${flake(12, 12, 7.5)}" stroke="var(--wx-snow)" stroke-width="2.4" fill="none"/>`,
        drop: `<path d="M12 4.5s5.5 6 5.5 9.8a5.5 5.5 0 0 1-11 0C6.5 10.5 12 4.5 12 4.5z" fill="var(--wx-rain)"/>`,
        sunset: horizon("M12 2.5v7M8.6 6.4 12 9.6l3.4-3.2"),
        sunrise: horizon("M12 9.6V2.5M8.6 5.7 12 2.5l3.4 3.2"),
    };
    let uid = 0;
    const paint = (name) => G[name].replaceAll("{i}", `wx${++uid}`);
    const wx = (name, size = 20) => `<svg class="wx" width="${size}" height="${size}" viewBox="0 0 24 24" aria-hidden="true">${paint(name)}</svg>`;
    const WORDS = { rain: "Light rain", cloud: "Cloudy", moon: "Clear", partly: "Mostly clear", sun: "Sunny", snow: "Snow" };

    // One cool-to-warm ramp across the whole week, so a bar or a line segment says where it sits.
    const RAMP = theme === "day" ? ["#2b6cb0", "#6f8a6a", "#b45f12"] : ["#8fb6e6", "#c9d6c8", "#ffc98a"];
    const MIN = Math.min(...days.map((d) => d[3]));
    const MAX = Math.max(...days.map((d) => d[2]));
    const pct = (c) => ((c - MIN) / (MAX - MIN)) * 100;
    const rgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
    const mix = (a, b, t) => `rgb(${rgb(a).map((v, i) => Math.round(v + (rgb(b)[i] - v) * t)).join(" ")})`;
    const ramp = (c) => {
        const t = Math.min(1, Math.max(0, pct(c) / 100));
        return t < 0.5 ? mix(RAMP[0], RAMP[1], t * 2) : mix(RAMP[1], RAMP[2], (t - 0.5) * 2);
    };

    const hour = (i) => {
        if (i === 0) return "Now";
        const h = (14 + i) % 24;
        return h === 0 ? "12 am" : h === 12 ? "12 pm" : h < 12 ? `${h} am` : `${h - 12} pm`;
    };
    const say = (i) => `${WORDS[codes[i]]}${rain[i] >= 30 ? ` · ${rain[i]}% rain` : ""}`;

    const halo = (glyph, sky = "", extra = "") => `<div class="halo" style="${sky ? `--sky:${sky}` : ""}">${glyph}${extra}</div>`;
    const windLead = () =>
        halo(icon("wind", 23).replace("<svg ", '<svg style="stroke-width:1.8" '), "", `<svg class="dir icon" width="12" height="12" viewBox="0 0 24 24" style="rotate:90deg" aria-hidden="true"><path d="M12 19V5M6.5 10.5 12 5l5.5 5.5" stroke-width="2.4"/></svg>`);
    const STATUS = `<div class="status"><span class="line">Offline · 3 h ago</span><span class="chip control">Try again</span></div>`;

    // `scrubAnchor` hands the centre to the hovered hour (option 05); otherwise the centre always says now.
    // `now` and `next` swap in another current condition (the snow, ice and fog pages).
    function header({ stale = false, scrubAnchor, gaze = {}, now: n = now, next = ["rain", ...now.clears, "Rain clears"] } = {}) {
        const s = scrubAnchor;
        const main = s === undefined ? anchor(`${n.temp}`, "°C") : anchor(`${Math.round(temps[s])}`, "°C");
        const under = stale ? STATUS : s === undefined ? `<div class="line">${n.label} · feels like ${deg(n.feels)}</div>` : `<div class="line">${hour(s)} · ${say(s)}</div>`;
        return (
            corners("Weather") +
            widget("l", windLead(), `${now.wind}`, "km/h", "Wind from the west", "Widget L · wind, halo not orb") +
            core("neutral", { gazeY: 0.7, ...gaze }, main, under) +
            widget("r", halo(wx(next[0], 26), next[0] === "snow" ? "var(--wx-snow)" : next[0] === "fog" ? "" : "var(--wx-rain)"), next[1], next[2], next[3], "Widget R · next change; Sunset when dry")
        );
    }

    // Chart geometry: a 36 px top band stays free for sun marks and readouts; the horizon sits 30 px above the bottom.
    const W = 688;
    const H = 170;
    const PAD = 24;
    const HZ = H - 30;
    const step = (W - PAD * 2) / (temps.length - 1);
    const x = (i) => PAD + i * step;
    const lo = Math.min(...temps);
    const hi = Math.max(...temps);
    const y = (c) => 54 + (1 - (c - lo) / (hi - lo)) * 56;
    const SUNSET = 2.73;
    const SUNRISE = 17.2;
    const LABELS = [0, 3, 6, 9, 12, 15, 18, 21];

    // Fritsch–Carlson monotone cubic: no overshoot between samples, so flat stretches stay flat.
    function monotone(pts) {
        const n = pts.length;
        const d = pts.slice(1).map((p, i) => (p[1] - pts[i][1]) / (p[0] - pts[i][0]));
        const t = pts.map((_, i) => (i === 0 ? d[0] : i === n - 1 ? d[n - 2] : d[i - 1] * d[i] <= 0 ? 0 : (d[i - 1] + d[i]) / 2));
        for (let i = 0; i < n - 1; i++) {
            if (d[i] === 0) {
                t[i] = t[i + 1] = 0;
                continue;
            }
            const a = t[i] / d[i];
            const b = t[i + 1] / d[i];
            const s = a * a + b * b;
            if (s > 9) {
                t[i] = (3 / Math.sqrt(s)) * a * d[i];
                t[i + 1] = (3 / Math.sqrt(s)) * b * d[i];
            }
        }
        let path = `M${pts[0][0]},${pts[0][1]}`;
        for (let i = 0; i < n - 1; i++) {
            const h = (pts[i + 1][0] - pts[i][0]) / 3;
            path += ` C${pts[i][0] + h},${pts[i][1] + t[i] * h} ${pts[i + 1][0] - h},${pts[i + 1][1] - t[i + 1] * h} ${pts[i + 1][0]},${pts[i + 1][1]}`;
        }
        return path;
    }

    const STARS = [
        [196, 14, 0.9],
        [238, 30, 0.7],
        [281, 11, 1.1],
        [318, 25, 0.8],
        [352, 9, 0.7],
        [389, 32, 1],
        [421, 17, 0.8],
        [262, 44, 0.6],
        [366, 46, 0.6],
    ];

    // `holes` are the dots: the line and the guide stop short of them instead of running under an outline.
    function defs(holes, wet, shift) {
        const s = (h) => `${((x(h) / W) * 100).toFixed(1)}%`;
        const glowOpacity = theme === "day" ? 0.28 : 0.3;
        const box = `maskUnits="userSpaceOnUse" x="0" y="0" width="${W}" height="${H}"`;
        return `<defs>
            <linearGradient id="band" x1="0" x2="1">
                <stop offset="0" stop-color="var(--sky-day)"/><stop offset="${s(SUNSET - 0.8)}" stop-color="var(--sky-day)"/>
                <stop offset="${s(SUNSET + 2.2)}" stop-color="var(--sky-night)"/><stop offset="${s(SUNRISE - 2.2)}" stop-color="var(--sky-night)"/>
                <stop offset="${s(SUNRISE + 1)}" stop-color="var(--sky-day)"/><stop offset="1" stop-color="var(--sky-day)"/>
            </linearGradient>
            <radialGradient id="glow"><stop offset="0" stop-color="var(--sky-dusk)" stop-opacity="${glowOpacity}"/><stop offset=".55" stop-color="var(--sky-dusk)" stop-opacity="${glowOpacity * 0.3}"/><stop offset="1" stop-color="var(--sky-dusk)" stop-opacity="0"/></radialGradient>
            <linearGradient id="hzg" gradientUnits="userSpaceOnUse" x1="0" x2="0" y1="${HZ - 30}" y2="${HZ - 2}"><stop offset="0" stop-color="white"/><stop offset="1" stop-color="white" stop-opacity="0"/></linearGradient>
            <mask id="hz" ${box}><rect width="${W}" height="${H}" fill="url(#hzg)"/></mask>
            <linearGradient id="edgeg"><stop offset="0" stop-color="white" stop-opacity="0"/><stop offset=".04" stop-color="white"/><stop offset=".96" stop-color="white"/><stop offset="1" stop-color="white" stop-opacity="0"/></linearGradient>
            <mask id="edge" ${box}><rect width="${W}" height="${H}" fill="url(#edgeg)"/></mask>
            <mask id="cut" ${box}><rect width="${W}" height="${H}" fill="white"/>${holes.map(([cx, cy, r]) => `<circle cx="${cx}" cy="${cy}" r="${r}"/>`).join("")}</mask>
            <linearGradient id="area" gradientUnits="userSpaceOnUse" x1="0" x2="0" y1="54" y2="${HZ - 4}"><stop offset="0" stop-color="var(--ink)" stop-opacity=".13"/><stop offset="1" stop-color="var(--ink)" stop-opacity="0"/></linearGradient>
            <linearGradient id="veil" gradientUnits="userSpaceOnUse" x1="0" x2="0" y1="${HZ - 26}" y2="${HZ}"><stop offset="0" stop-color="var(${wet})" stop-opacity=".5"/><stop offset="1" stop-color="var(${wet})" stop-opacity=".08"/></linearGradient>
            <linearGradient id="warm" gradientUnits="userSpaceOnUse" x1="0" x2="0" y1="${y(hi)}" y2="${y(lo)}"><stop offset="0" stop-color="${ramp(hi + shift)}"/><stop offset=".5" stop-color="${ramp((hi + lo) / 2 + shift)}"/><stop offset="1" stop-color="${ramp(lo + shift)}"/></linearGradient>
            <filter id="soft" x="-5%" y="-30%" width="110%" height="160%"><feGaussianBlur stdDeviation="3"/></filter>
            <filter id="bloom" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="3.5"/></filter>
        </defs>`;
    }

    // Precipitation under 30 % stays out of the picture; what's left is one soft veil with its peak said in numbers.
    // The mark follows the phase that falls: a drop for anything liquid (rain, drizzle, freezing rain), a flake for snow.
    function veil(kind) {
        if (!kind) return "";
        const v = rain.map((p) => (p >= 30 ? p : 0));
        const last = v.findLastIndex((p) => p > 0);
        if (last < 0) return "";
        const yv = (p) => HZ - p * 0.3;
        const pts = [[0, yv(v[0])], ...v.slice(0, last + 2).map((p, i) => [x(i), yv(p)])];
        const peak = v.indexOf(Math.max(...v));
        // Kept under the line when rain falls on a cold stretch, and above the axis either way.
        const ly = Math.min(HZ - 6, Math.max(yv(v[peak]) - 9, y(temps[peak]) + 18));
        return `<path d="${monotone(pts)} L${x(last + 1)},${HZ} L0,${HZ}Z" fill="url(#veil)"/>
            <svg x="${x(peak) - 5}" y="${ly - 10}" width="12" height="12" viewBox="0 0 24 24">${paint(kind === "snow" ? "flake" : "drop")}</svg>
            <text class="rainpct${kind === "snow" ? " snow" : ""}" x="${x(peak) + 9}" y="${ly}">${v[peak]}%</text>`;
    }

    const sunMark = (h, name, label) =>
        `<g class="sunmark"><svg x="${x(h) - 9}" y="8" width="18" height="18" viewBox="0 0 24 24">${paint(name)}</svg><text class="mark" x="${x(h) + 13}" y="22">${label}</text></g>`;

    // Now is a small lantern: a bloom and an accent ring around a ground-coloured core, so even a pale tint never reads as the solid scrub dot.
    const nowDot = (cx, cy) =>
        `<circle cx="${cx}" cy="${cy}" r="13" fill="var(--accent)" opacity=".32" filter="url(#bloom)"/><circle cx="${cx}" cy="${cy}" r="5.2" fill="var(--accent)"/><circle cx="${cx}" cy="${cy}" r="2.4" fill="${theme === "day" ? "#fffaf3" : "#0b1426"}"/>`;

    // `scrub` is an hour index; `band` writes its readout into the top band; `day` names a day other than today;
    // `kind` is what falls ("rain", "snow" or null for dry) and `shift` moves the sample curve to another day's temperatures.
    function chart({ scrub, band = false, day, kind = "rain", shift = 0, spec = "Next 24 h · sky, temperature, rain · {w} × {h}" } = {}) {
        const pts = temps.map((c, i) => [x(i), y(c)]);
        const line = monotone(pts);
        const end = pts.length - 1;
        const area = `M0,${pts[0][1]} L${line.slice(1)} L${W},${pts[end][1]} L${W},${HZ} L0,${HZ}Z`;
        const scrubbing = scrub !== undefined;
        const holes = [...(day ? [] : [[x(0), y(temps[0]), 8]]), ...(scrubbing ? [[x(scrub), y(temps[scrub]), 7.5]] : [])];
        const night = theme === "day" ? "" : STARS.map(([sx, sy, r]) => `<circle cx="${sx}" cy="${sy}" r="${r}" fill="var(--ink)" opacity=".45"/>`).join("");
        const labels = LABELS.map(
            (i) => `<text x="${x(i)}" y="${y(temps[i]) - 14}" text-anchor="middle" font-size="15" font-weight="450">${deg(Math.round(temps[i] + shift))}</text>`,
        ).join("");
        // Another day has no "now": its first hour is just a time.
        const axis = LABELS.map((i) => (i === 0 && day ? `<text class="lbl" x="${x(0)}" y="${H - 11}" text-anchor="middle">2 pm</text>` : `<text class="lbl" x="${x(i)}" y="${H - 11}" text-anchor="middle"${i === 0 ? ' style="fill:var(--ink)"' : ""}>${hour(i)}</text>`)).join("");
        const marks = sunMark(SUNSET, "sunset", "4:44 pm") + sunMark(SUNRISE, "sunrise", "7:12 am");
        const readout =
            band && scrubbing
                ? `<text class="readout" x="${W - 20}" y="22" text-anchor="end" font-size="14" font-weight="500">${hour(scrub)} · ${deg(Math.round(temps[scrub] + shift))}<tspan class="mark" dx="8">${say(scrub)}</tspan></text>`
                : "";
        const sc = scrubbing
            ? `<line x1="${x(scrub)}" x2="${x(scrub)}" y1="36" y2="${HZ}" stroke="var(--ink)" stroke-opacity=".45" stroke-dasharray="2 4" mask="url(#cut)"/><circle cx="${x(scrub)}" cy="${y(temps[scrub])}" r="4.5" fill="var(--ink)"/>`
            : "";
        return `<svg class="sky${scrubbing ? " scrubbing" : ""}" viewBox="0 0 ${W} ${H}" data-spec="${spec}">
            ${defs(holes, kind === "snow" ? "--wx-snow" : "--wx-rain", shift)}
            <rect width="${W}" height="${H}" fill="url(#band)"/>
            <g mask="url(#hz)"><ellipse cx="${x(SUNSET)}" cy="${HZ - 4}" rx="96" ry="74" fill="url(#glow)"/><ellipse cx="${x(SUNRISE)}" cy="${HZ - 4}" rx="96" ry="74" fill="url(#glow)"/></g>
            ${night}${veil(kind)}
            <path d="${area}" fill="url(#area)" mask="url(#edge)"/>
            <g mask="url(#cut)"><path d="${line}" fill="none" stroke="url(#warm)" stroke-width="7" opacity=".28" filter="url(#soft)"/><path d="${line}" fill="none" stroke="url(#warm)" stroke-width="2.4" stroke-linecap="round"/></g>
            ${day ? `<text class="mark" x="18" y="22">${day}</text>` : nowDot(x(0), y(temps[0]))}${marks}
            <g class="temps">${labels}</g>${axis}${readout}${sc}
        </svg>`;
    }

    // Runs after layout: a sun mark steps aside only when its measured box actually meets the readout.
    function declutter() {
        for (const r of document.querySelectorAll(".sky .readout")) {
            const a = r.getBBox();
            for (const m of r.ownerSVGElement.querySelectorAll(".sunmark")) {
                const b = m.getBBox();
                if (b.x < a.x + a.width + 28 && b.x + b.width + 28 > a.x) m.style.display = "none";
            }
        }
    }

    // The page's weather backdrop: a few tiled planes that only translate, so it costs a handful of compositor layers, not a particle loop.
    const T = 220;
    const seeded = (seed) => () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    // A hair of blur softens every edge without the halo that made flakes read as dust.
    const svgUrl = (w, h, body, blur = 0.45) => `url("data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" preserveAspectRatio="none"><filter id="b" filterUnits="userSpaceOnUse" x="-60" y="-60" width="${w + 120}" height="${h + 120}"><feGaussianBlur stdDeviation="${blur}"/></filter><g filter="url(#b)">${body}</g></svg>`)}")`;
    const between = (r, [a, b]) => a + r() * (b - a);
    // Streaks fade in from the tail; flakes and haze are soft-edged, so no particle ever has a hard outline.
    const streaks = (r, n, len, w) =>
        `<defs><linearGradient id="g" x2="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity="0"/><stop offset="1" stop-color="#fff"/></linearGradient></defs>` +
        Array.from({ length: Math.max(1, Math.round(n)) }, () => {
            const l = between(r, len);
            return `<rect x="${between(r, [2, T - 2]).toFixed(1)}" y="${between(r, [0, T - l]).toFixed(1)}" width="${w}" height="${l.toFixed(1)}" rx="${w / 2}" fill="url(#g)" fill-opacity="${between(r, [0.5, 1]).toFixed(2)}"/>`;
        }).join("");
    // Near snow is real six-armed crystals at random turns (branched up close); far snow is crisp dots. No glow: a halo reads as dust.
    const crystal = (x, y, a, rot, branch) =>
        [0, 60, 120, 180, 240, 300]
            .map((d) => {
                const t = ((d + rot) * Math.PI) / 180;
                const p = (k, off = 0) => `${(x + k * a * Math.cos(t + off)).toFixed(1)} ${(y + k * a * Math.sin(t + off)).toFixed(1)}`;
                return `M${x.toFixed(1)} ${y.toFixed(1)}L${p(1)}` + (branch ? `M${p(0.55)}L${p(0.85, 0.42)}M${p(0.55)}L${p(0.85, -0.42)}` : "");
            })
            .join("");
    const flakes = (r, n, size, branch) =>
        `<g stroke="#fff" stroke-linecap="round" fill="none">` +
        Array.from({ length: Math.max(1, Math.round(n)) }, () => {
            const a = between(r, size);
            const x = between(r, [a + 1, T - a - 1]);
            const y = between(r, [a + 1, T - a - 1]);
            return `<path d="${crystal(x, y, a, between(r, [0, 60]), branch)}" stroke-width="${branch ? 1.1 : 0.9}" stroke-opacity="${between(r, [0.75, 1]).toFixed(2)}"/>`;
        }).join("") +
        `</g>`;
    const specks = (r, n, size) =>
        Array.from({ length: Math.max(1, Math.round(n)) }, () => {
            const a = between(r, size);
            return `<circle cx="${between(r, [a, T - a]).toFixed(1)}" cy="${between(r, [a, T - a]).toFixed(1)}" r="${a.toFixed(1)}" fill="#fff" fill-opacity="${between(r, [0.6, 1]).toFixed(2)}"/>`;
        }).join("");
    // Haze wraps sideways: each bank is drawn twice, one tile apart, so the drift never shows a seam.
    const banks = (r, n) =>
        `<defs><radialGradient id="h"><stop offset="0" stop-color="#fff" stop-opacity=".9"/><stop offset=".45" stop-color="#fff" stop-opacity=".45"/><stop offset=".75" stop-color="#fff" stop-opacity=".12"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></radialGradient></defs>` +
        Array.from({ length: n }, () => {
            const cx = between(r, [0, 2 * T]);
            const e = `cy="${between(r, [70, T - 50]).toFixed(0)}" rx="${between(r, [170, 240]).toFixed(0)}" ry="${between(r, [40, 60]).toFixed(0)}" fill="url(#h)" fill-opacity="${between(r, [0.5, 1]).toFixed(2)}"`;
            return `<ellipse cx="${cx.toFixed(0)}" ${e}/><ellipse cx="${(cx - 2 * T).toFixed(0)}" ${e}/><ellipse cx="${(cx + 2 * T).toFixed(0)}" ${e}/>`;
        }).join("");
    // [tile body, seconds per tile, sway px]; near planes first. Counts are per 220 px tile at moderate strength.
    const PLANES = {
        rain: (r, k) => [[streaks(r, 3 * k, [26, 38], 1.4), 0.55], [streaks(r, 5 * k, [16, 24], 1.1), 0.85]],
        freezing: (r, k) => [[streaks(r, 3 * k, [12, 18], 1.6), 0.8], [streaks(r, 5 * k, [7, 11], 1.2), 1.2]],
        snow: (r, k) => [[flakes(r, 1 * k, [6, 8], true), 9, 9], [flakes(r, 2.5 * k, [3.6, 4.6]), 13, 12], [specks(r, 4 * k, [1.1, 1.6]), 20, 16]],
        fog: (r) => [[banks(r, 3), 70], [banks(r, 3), 110]],
    };
    const STRENGTH = { light: 0.6, moderate: 1, heavy: 1.6 };
    // `kind` is null for clear, cloudy or overcast: the glass stays empty. Slant follows the wind, drifting the way it blows.
    function atmos(kind, { strength = "moderate", wind = 14, from = "W" } = {}) {
        if (!kind) return "";
        const r = seeded(7);
        const k = STRENGTH[strength];
        const lean = Math.min(16, wind * 0.6) * (from === "E" ? 1 : -1);
        const planes = PLANES[kind](r, k)
            .map(([body, d, sway = 0]) => {
                // Fog is one tall tile that only repeats sideways, so its banks never stack into stripes.
                const fog = kind === "fog";
                const tw = fog ? 2 * T : T;
                return `<i style='--d:${d}s;--sway:${sway}px;mask-image:${svgUrl(tw, T, body, fog ? 14 : 0.45)};mask-size:${tw}px ${fog ? "100%" : `${T}px`};mask-repeat:${fog ? "repeat-x" : "repeat"}'></i>`;
            })
            .join("");
        return `<div class="atmos ${kind}" aria-hidden="true" data-spec="Backdrop · ${kind}, ${strength}"><div class="tilt" style="rotate:${kind === "fog" ? 0 : lean}deg">${planes}</div></div>`;
    }

    window.Sky = { atmos, wx, ramp, pct, hour, header, chart, declutter, WORDS };
})();
