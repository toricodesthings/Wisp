// Shared Home 04 Celestial Alcoves top stage + Silk Hearth waveform helper for Home Music widget drafts.
(function () {
    const { icon, wisp } = Kit;
    const { shelf } = Shell;
    const { wx, ramp, atmos } = Sky;
    const C = Clock;
    const H = HomeKit;
    const M = MusicKit;
    const isDay = H.isDay;

    const polar = (cx, cy, r, deg) => {
        const a = ((deg - 90) * Math.PI) / 180;
        return [+(cx + r * Math.cos(a)).toFixed(2), +(cy + r * Math.sin(a)).toFixed(2)];
    };
    const arcPath = (cx, cy, r, a0, a1) => {
        const [x0, y0] = polar(cx, cy, r, a0);
        const [x1, y1] = polar(cx, cy, r, a1);
        const large = Math.abs(a1 - a0) > 180 ? 1 : 0;
        const sweep = a1 >= a0 ? 1 : 0;
        return `M${x0},${y0} A${r},${r} 0 ${large} ${sweep} ${x1},${y1}`;
    };

    function leftDialSvg(L) {
        const cx = 34;
        const cy = 34;
        const r = 28.5;
        const ticks = Array.from({ length: 12 }, (_, i) => {
            const [x1, y1] = polar(cx, cy, r - 4.2, i * 30);
            const [x2, y2] = polar(cx, cy, r - 2.2, i * 30);
            return `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="var(--ink-muted)" stroke-opacity="${i % 3 === 0 ? ".42" : ".2"}" stroke-width="1" stroke-linecap="round"/>`;
        }).join("");

        const running = L.status === "running";
        const paused = L.status === "paused";
        const sweep = L.status === "ready" ? 270 : Math.max(12, Math.min(352, L.frac * 360));
        const [tx, ty] = polar(cx, cy, r, sweep);
        const col = running ? "url(#remb-hm)" : paused ? "var(--ink-soft)" : "var(--accent)";
        const op = running ? 1 : paused ? 0.55 : 0.36;
        return `<svg class="ring" width="68" height="68" viewBox="0 0 68 68" aria-hidden="true">
            <defs>
                ${H.bloomDef("rb-hm", 2.5)}
                <linearGradient id="remb-hm" x1="0" x2="1" y1="0" y2="1"><stop offset="0" stop-color="var(--wx-sun-top)"/><stop offset="1" stop-color="var(--wx-sun-low)"/></linearGradient>
            </defs>
            <circle cx="${cx}" cy="${cy}" r="${r}" fill="none" stroke="var(--track)" stroke-width="2.8"/>
            ${ticks}
            <path d="${arcPath(cx, cy, r, 0, sweep)}" fill="none" stroke="${col}" stroke-opacity="${op}" stroke-width="3.3" stroke-linecap="round"/>
            ${H.dot(tx, ty, running ? 3.8 : 3.2, running ? "var(--accent)" : paused ? "var(--ink-soft)" : "var(--accent)", "rb-hm")}
        </svg>`;
    }

    function rightDialSvg(Wx, wxWash) {
        const cx = 34;
        const cy = 34;
        const r = 29;
        const a0 = -125;
        const a1 = 125;
        const p = H.rangePct(Wx.temp, Wx.lo, Wx.hi) / 100;
        const aNow = a0 + p * (a1 - a0);
        const [nx, ny] = polar(cx, cy, r, aNow);
        const nowCol = ramp(Wx.temp);
        return `<svg class="ring" width="68" height="68" viewBox="0 0 68 68" aria-hidden="true">
            <defs>
                ${H.bloomDef("wb-hm", 2.5)}
                <radialGradient id="skyLens-hm" cx=".5" cy=".35" r=".7">
                    <stop offset="0" stop-color="${wxWash}" stop-opacity="${isDay ? ".22" : ".28"}"/>
                    <stop offset="1" stop-color="${wxWash}" stop-opacity="${isDay ? ".04" : ".06"}"/>
                </radialGradient>
                <linearGradient id="thArc-hm" x1="0" x2="1" y1="1" y2="0">
                    <stop offset="0" stop-color="${ramp(Wx.lo)}"/>
                    <stop offset="1" stop-color="${ramp(Wx.hi)}"/>
                </linearGradient>
            </defs>
            <circle cx="${cx}" cy="${cy}" r="23" fill="url(#skyLens-hm)"/>
            <circle cx="${cx}" cy="${cy}" r="23" fill="none" stroke="var(--glass-rim)" stroke-opacity="${isDay ? ".6" : ".34"}" stroke-width="1"/>
            <path d="${arcPath(cx, cy, r, a0, a1)}" fill="none" stroke="var(--track)" stroke-width="2.8" stroke-linecap="round"/>
            <path d="${arcPath(cx, cy, r, a0, a1)}" fill="none" stroke="url(#thArc-hm)" stroke-width="3" stroke-linecap="round" opacity=".9"/>
            ${H.dot(nx, ny, 3.6, nowCol, "wb-hm")}
        </svg>`;
    }

    function centerCrestSvg(t) {
        const W = 204;
        const HH = 138;
        const cx = W / 2;
        const cy = 112;
        const r = 102;
        const a0 = -58;
        const a1 = 58;
        const frac = t.night
            ? t.hours >= t.set
                ? (t.hours - t.set) / (24 - t.set + t.rise)
                : (24 - t.set + t.hours) / (24 - t.set + t.rise)
            : (t.hours - t.rise) / (t.set - t.rise);
        const u = Math.max(0.05, Math.min(0.95, frac));
        const aNow = a0 + u * (a1 - a0);
        const [nx, ny] = polar(cx, cy, r, aNow);
        const col = t.night ? "var(--lunar)" : "var(--accent)";
        const [zx, zy] = polar(cx, cy, r, 0);
        const star = `<path d="M${zx} ${zy - 4.2}Q${zx} ${zy} ${zx + 4.2} ${zy}Q${zx} ${zy} ${zx} ${zy + 4.2}Q${zx} ${zy} ${zx - 4.2} ${zy}Q${zx} ${zy} ${zx} ${zy - 4.2}Z" fill="${col}" opacity=".78"/>`;
        return `<svg class="crest" width="${W}" height="${HH}" viewBox="0 0 ${W} ${HH}" aria-hidden="true">
            <defs>
                ${H.bloomDef("cb-hm", 2.8)}
                <linearGradient id="crestG-hm" x1="0" x2="1">
                    <stop offset="0" stop-color="${col}" stop-opacity=".26"/>
                    <stop offset="1" stop-color="${col}"/>
                </linearGradient>
                <radialGradient id="crestGlow-hm" cx=".5" cy=".08" r=".72">
                    <stop offset="0" stop-color="${col}" stop-opacity="${isDay ? ".07" : ".09"}"/>
                    <stop offset="1" stop-color="${col}" stop-opacity="0"/>
                </radialGradient>
            </defs>
            <ellipse cx="${cx}" cy="44" rx="84" ry="38" fill="url(#crestGlow-hm)"/>
            <path d="${arcPath(cx, cy, r, a0, a1)}" fill="none" stroke="var(--ink-muted)" stroke-opacity=".26" stroke-width="1.3" stroke-dasharray="2 4.5" stroke-linecap="round"/>
            <path d="${arcPath(cx, cy, r, a0, aNow)}" fill="none" stroke="url(#crestG-hm)" stroke-width="2" stroke-linecap="round"/>
            ${star}
            ${H.dot(nx, ny, 4.2, col, "cb-hm")}
        </svg>`;
    }

    // Harmonic Silk Wave matching 04-silk-hearth (dual-mirrored silk ribbon wrapping soft centered capsule bars).
    let uidSeq = 0;
    function silkWaveSvg(frac, washColor, { width = 228, height = 26, samples = 34, barCount = 40, barW = 1.8, amp = 10.5, dotR = 3.4, cls = "hm-wave-svg", spec = "" } = {}) {
        const uid = ++uidSeq;
        const mid = height / 2;
        const raw = M.waveEnvelope(samples);
        const maxV = Math.max(...raw);
        const env = raw.map((v) => 0.14 + 0.86 * Math.pow(v / maxV, 1.35));
        const ptsTop = env.map((v, i) => [(i / (samples - 1)) * width, mid - v * amp]);
        const ptsBot = env.map((v, i) => [(i / (samples - 1)) * width, mid + v * amp]);

        function smoothPath(pts, move = true) {
            let d = move ? `M${pts[0][0].toFixed(1)},${pts[0][1].toFixed(1)}` : `L${pts[0][0].toFixed(1)},${pts[0][1].toFixed(1)}`;
            for (let i = 0; i < pts.length - 1; i++) {
                const [x0, y0] = pts[i];
                const [x1, y1] = pts[i + 1];
                const mx = ((x0 + x1) / 2).toFixed(1);
                const my = ((y0 + y1) / 2).toFixed(1);
                d += ` Q${x0.toFixed(1)},${y0.toFixed(1)} ${mx},${my}`;
            }
            const last = pts[pts.length - 1];
            return `${d} T${last[0].toFixed(1)},${last[1].toFixed(1)}`;
        }

        const step = width / barCount;
        const minH = height <= 22 ? 2.0 : 2.2;
        const barsMarkup = (fill, baseOp) =>
            Array.from({ length: barCount }, (_, i) => {
                const u = (i + 0.5) / barCount;
                const f = u * (samples - 1);
                const i0 = Math.floor(f);
                const i1 = Math.min(samples - 1, i0 + 1);
                const t = f - i0;
                const envVal = env[i0] * (1 - t) + env[i1] * t;
                const rhythm = 0.54 + 0.28 * Math.abs(Math.sin(i * 2.17 + 0.55));
                const bh = Math.max(minH, +(envVal * amp * 2 * rhythm).toFixed(1));
                const x = +(i * step + (step - barW) / 2).toFixed(2);
                const y = +(mid - bh / 2).toFixed(2);
                const op = +(baseOp * (0.76 + 0.24 * envVal)).toFixed(2);
                return `<rect x="${x}" y="${y}" width="${barW}" height="${bh}" rx="${(barW / 2).toFixed(2)}" fill="${fill}" opacity="${op}"/>`;
            }).join("");

        const topD = smoothPath(ptsTop, true);
        const botD = smoothPath(ptsBot, true);
        const botRevD = smoothPath([...ptsBot].reverse(), false);
        const areaD = `${topD} ${botRevD} Z`;
        const px = +(frac * width).toFixed(1);
        const padY = height <= 22 ? 2.5 : 3;
        const specAttr = spec ? ` data-spec="${spec}"` : "";

        return `<svg class="${cls}" viewBox="0 0 ${width} ${height}"${specAttr}>
            <defs>
                ${M.bloomDef(`hm-sb-${uid}`, 2.4)}
                <clipPath id="hm-cp-${uid}"><rect x="0" y="0" width="${px}" height="${height}"/></clipPath>
                <clipPath id="hm-cr-${uid}"><rect x="${px}" y="0" width="${width - px}" height="${height}"/></clipPath>
                <linearGradient id="hm-sf-${uid}" x1="0" x2="1">
                    <stop offset="0" stop-color="${washColor}" stop-opacity="${isDay ? 0.16 : 0.19}"/>
                    <stop offset="1" stop-color="var(--accent)" stop-opacity="${isDay ? 0.24 : 0.28}"/>
                </linearGradient>
                <linearGradient id="hm-ss-${uid}" gradientUnits="userSpaceOnUse" x1="0" x2="${px}">
                    <stop offset="0" stop-color="${washColor}" stop-opacity=".78"/>
                    <stop offset="1" stop-color="var(--accent)"/>
                </linearGradient>
            </defs>
            <g clip-path="url(#hm-cr-${uid})">
                <path d="${areaD}" fill="var(--ink)" opacity="${isDay ? 0.045 : 0.05}"/>
                ${barsMarkup("var(--ink-muted)", isDay ? 0.24 : 0.26)}
                <path d="${topD}" fill="none" stroke="var(--ink-muted)" stroke-opacity=".36" stroke-width="1.1" stroke-linecap="round"/>
                <path d="${botD}" fill="none" stroke="var(--ink-muted)" stroke-opacity=".22" stroke-width="0.9" stroke-linecap="round"/>
            </g>
            <g clip-path="url(#hm-cp-${uid})">
                <path d="${areaD}" fill="url(#hm-sf-${uid})"/>
                ${barsMarkup(`url(#hm-ss-${uid})`, isDay ? 0.52 : 0.56)}
                <path d="${topD}" fill="none" stroke="url(#hm-ss-${uid})" stroke-width="1.5" stroke-linecap="round"/>
                <path d="${botD}" fill="none" stroke="url(#hm-ss-${uid})" stroke-opacity=".55" stroke-width="1.05" stroke-linecap="round"/>
            </g>
            <line x1="${px}" x2="${px}" y1="${padY}" y2="${height - padY}" stroke="var(--accent)" stroke-opacity=".42" stroke-width="1.15" stroke-linecap="round"/>
            ${M.lanternDot(px, mid, dotR, "var(--accent)", `hm-sb-${uid}`)}
        </svg>`;
    }

    function renderHomeShell(scenarioKey, bottomHtml) {
        const s = H.SCENARIOS[scenarioKey];
        const L = s.left;
        const Wx = s.weather;
        const washMap = { rain: "var(--wx-rain)", snow: "var(--wx-snow)", cloud: "var(--atmos-fog)", partly: "var(--wx-sun)" };
        const wxWash = washMap[Wx.glyph] || "var(--sky-calm)";
        const coreCls = L.status === "running" ? "dial-core soft-act" : "dial-core lit";
        const leftSub = L.status === "running" ? L.label : L.status === "paused" ? "Paused" : "Timer";
        const leftGlowPct = L.status === "running" ? "26%" : "20%";

        const leftCard = `<div class="alcove l${L.status === "running" ? " active" : ""}">
            <div class="dial" style="--dial-glow:var(--accent);--dial-glow-pct:${leftGlowPct};--dial-glow-day:16%">
                ${leftDialSvg(L)}
                <span class="${coreCls}" aria-label="${L.status === "running" ? "Pause" : "Start"}">${icon(L.status === "running" ? "pause" : "play", 15)}</span>
            </div>
            <div class="copy">
                <div class="display fig${L.status === "running" ? " acc" : ""}">${L.figure}${L.unit ? `<span class="u">${L.unit}</span>` : ""}</div>
                <div class="sub-line">${leftSub}</div>
            </div>
        </div>`;

        const centerBay = `<div class="center">
            ${centerCrestSvg(s.time)}
            ${
                s.analog
                    ? `<div class="c-stack analog">
                           <div class="analog-halo" style="--analog-glow:${s.time.night ? "var(--lunar)" : "var(--accent)"}">${C.face({ size: 78, h: s.time.h, m: s.time.m, s: s.time.s, disc: false, numerals: true })}</div>
                           <div class="c-date">${s.date}</div>
                       </div>`
                    : `<div class="c-stack">
                           <div class="display c-num"><span class="sub ghost" aria-hidden="true">${s.time.suffix}</span>${s.time.main}<span class="sub">${s.time.suffix}</span></div>
                           <div class="c-date">${s.date}</div>
                           <div class="c-solar">${s.solar}</div>
                       </div>`
            }
        </div>`;

        const precipChip =
            Wx.rainPct >= 30
                ? `<span class="sub-dot">·</span><span class="sub-p${Wx.phase === "snow" ? " snow" : ""}">${wx(Wx.phase === "snow" ? "flake" : "drop", 10)}${Wx.rainPct}%</span>`
                : "";

        const rightCard = `<div class="alcove r" style="--wx-wash:${wxWash}">
            ${Wx.sky ? atmos(...Wx.sky).replace(/ data-spec="[^"]*"/, "") : ""}
            <div class="dial" style="--dial-glow:${wxWash};--dial-glow-pct:32%;--dial-glow-day:22%">
                ${rightDialSvg(Wx, wxWash)}
                <span class="dial-core" style="pointer-events:none">${wx(Wx.glyph, 28)}</span>
            </div>
            <div class="copy">
                <div class="display fig">${H.deg(Wx.temp)}<span class="deg-u">${Wx.unit}</span></div>
                <div class="sub-line"><span>${Wx.cond}</span>${precipChip}</div>
            </div>
        </div>`;

        const header = M.corners("Home") + `<div class="home-top"><div>${wisp(s.pose, 64, s.gaze)}</div></div>`;
        return shelf(header + `<div class="stage">${leftCard}${centerBay}${rightCard}</div>` + `<div class="home-bottom">${bottomHtml}</div>`, "home-shelf");
    }

    window.HomeStage = { renderHomeShell, silkWaveSvg };
})();
