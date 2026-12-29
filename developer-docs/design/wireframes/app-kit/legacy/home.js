// Shared Home wireframe data & bottom bars (MusicBar & SoundBar kept as-is) plus mini sky/glyph helpers.
(function () {
    const { icon, wisp, theme } = Kit;
    const { corners } = Shell;
    const isDay = theme === "day";
    const ground = isDay ? "#f8f6f3" : "#0b1426";

    // Six Home scenarios shared across all three wireframe directions for 1:1 side-by-side comparison.
    const SCENARIOS = {
        home: {
            pose: "neutral",
            gaze: { gazeY: 0.6 },
            time: { main: "2:32", suffix: "pm", h: 14, m: 32, s: 18, hours: 14.54, night: false, rise: 7.2, set: 16.73 },
            date: "Friday, 27 November",
            solar: "Sunset in 2 h",
            solarShort: "Sunset 4:44 pm",
            left: {
                kind: "timer",
                status: "running",
                figure: "18:42",
                unit: "",
                totalMin: 25,
                spentMin: 6.3,
                frac: 18.7 / 25,
                label: "Ends 2:51 pm",
                tag: "25 min timer",
            },
            weather: {
                temp: 8,
                unit: "C",
                hi: 9,
                lo: 2,
                glyph: "rain",
                cond: "Light rain",
                detail: "Clears 4 pm",
                rainPct: 80,
                phase: "rain",
                sky: ["rain", { strength: "light" }],
                warmth: 25,
                temps12: [8.2, 7.9, 7.1, 6.3, 5.6, 4.9, 4.4, 3.9, 3.4, 3.0, 2.6, 2.2],
                rain12: [80, 62, 24, 8, 4, 0, 0, 0, 0, 0, 0, 0],
            },
            bottom: "music",
        },
        "home-night": {
            // Mirrors the user's current screenshot 1:1 (11:35 pm, 24:56 Paused, 3°C Fog / Rain from 12 am, SoundBar 68%).
            pose: "drowsy",
            gaze: { gazeY: 0.3 },
            time: { main: "11:35", suffix: "pm", h: 23, m: 35, s: 0, hours: 23.58, night: true, rise: 7.2, set: 16.73 },
            date: "Friday, 27 November",
            solar: "Sunrise in 7 h",
            solarShort: "Sunrise 7:12 am",
            left: {
                kind: "timer",
                status: "paused",
                figure: "24:56",
                unit: "",
                totalMin: 25,
                spentMin: 0.07,
                frac: 24.93 / 25,
                label: "Paused · 25 min",
                tag: "Paused",
            },
            weather: {
                temp: 3,
                unit: "C",
                hi: 5,
                lo: 0,
                glyph: "cloud",
                cond: "Fog",
                detail: "Rain 12 am",
                rainPct: 55,
                phase: "rain",
                sky: ["fog"],
                warmth: 18,
                temps12: [3.0, 2.8, 2.5, 2.2, 1.8, 1.5, 1.2, 0.9, 0.7, 1.2, 2.4, 3.8],
                rain12: [10, 55, 65, 50, 30, 15, 0, 0, 0, 0, 0, 0],
            },
            bottom: "sound",
        },
        "home-analog": {
            pose: "neutral",
            gaze: { gazeY: 0.55 },
            analog: true,
            time: { main: "2:32", suffix: "pm", h: 14, m: 32, s: 18, hours: 14.54, night: false, rise: 7.2, set: 16.73 },
            date: "Friday, 27 November",
            solar: "Sunset in 2 h",
            solarShort: "Sunset 4:44 pm",
            left: {
                kind: "timer",
                status: "ready",
                figure: "25",
                unit: "min",
                totalMin: 25,
                spentMin: 0,
                frac: 1,
                label: "Timer · Ready",
                tag: "Ready",
            },
            weather: {
                temp: 6,
                unit: "C",
                hi: 8,
                lo: -1,
                glyph: "partly",
                cond: "Mostly clear",
                detail: "Sunset 4:44 pm",
                rainPct: 10,
                phase: null,
                sky: null,
                warmth: 62,
                temps12: [6.0, 5.8, 4.9, 3.6, 2.4, 1.5, 0.8, 0.2, -0.3, -0.7, -0.9, -0.6],
                rain12: [10, 10, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
            },
            bottom: "music",
        },
        "home-snow": {
            // Proves switchable widgets: Stopwatch in Left slot + Snow weather in Right slot.
            pose: "focused",
            gaze: { gazeX: -0.35, gazeY: 0.65 },
            time: { main: "2:32", suffix: "pm", h: 14, m: 32, s: 18, hours: 14.54, night: false, rise: 7.2, set: 16.73 },
            date: "Friday, 27 November",
            solar: "Sunset in 2 h",
            solarShort: "Sunset 4:44 pm",
            left: {
                kind: "stopwatch",
                status: "running",
                figure: "3:47",
                unit: "",
                laps: [62.4, 58.1, 65.9],
                live: 41.2,
                bestIdx: 1,
                label: "Lap 4 · Best 0:58",
                tag: "Stopwatch",
            },
            weather: {
                temp: 0,
                unit: "C",
                hi: 1,
                lo: -4,
                glyph: "snow",
                cond: "Light snow",
                detail: "Eases 6 pm",
                rainPct: 80,
                phase: "snow",
                sky: ["snow", { strength: "moderate" }],
                warmth: 8,
                temps12: [0.0, -0.4, -1.1, -1.8, -2.5, -3.1, -3.5, -3.8, -4.0, -3.6, -2.8, -1.9],
                rain12: [80, 75, 65, 50, 35, 15, 10, 0, 0, 0, 0, 0],
            },
            bottom: "music",
        },
    };

    const head = (s) => corners("Home") + `<div class="home-top"><div data-spec="Wisp · {h}px">${wisp(s.pose, 64, s.gaze)}</div></div>`;

    const musicBar = () => `<div class="home-bottom"><div class="music" data-spec="Music bar · kept as-is · {h}px">
        <div class="track"><div class="cover" style="width:40px;height:40px"></div><div style="min-width:0"><div class="t">Holocene</div><div class="s">Bon Iver</div></div></div>
        <div class="transport">
            <span class="orb" style="width:32px;height:32px;color:var(--ink)" aria-label="Previous">${icon("next", 14).replace("<svg", '<svg style="transform:scaleX(-1)"')}</span>
            <span class="pill lit" style="width:40px;height:40px" aria-label="Pause">${icon("pause", 16)}</span>
            <span class="orb" style="width:32px;height:32px;color:var(--ink)" aria-label="Next">${icon("next", 14)}</span>
        </div>
        <div class="elapsed"><span>1:42</span><div class="prog"><i style="width:30%"></i></div><span>5:37</span></div>
    </div></div>`;

    const soundBar = () => `<div class="home-bottom"><div class="music sound" data-spec="Sound bar · kept as-is · {h}px">
        <div class="track"><span class="home-device"><span class="orb" style="width:32px;height:32px">${icon("speaker", 16)}</span><span><span class="name">System output</span><span class="what">Output</span></span>${icon("down", 14)}</span></div>
        <div class="transport"><span class="pill control" style="width:40px;height:40px" aria-label="Mute">${icon("speaker", 16)}</span></div>
        <div class="elapsed"><span style="color:var(--ink-soft)">${icon("speaker", 14)}</span><div class="prog"><i style="width:68%"></i><span class="thumb" style="left:68%"></span></div><span>68%</span></div>
    </div></div>`;

    const bottom = (kind) => (kind === "sound" ? soundBar() : musicBar());

    // Monotone cubic spline (same smooth interpolation as Weather Skyline).
    function spline(pts) {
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
        let path = `M${pts[0][0].toFixed(1)},${pts[0][1].toFixed(1)}`;
        for (let i = 0; i < n - 1; i++) {
            const h = (pts[i + 1][0] - pts[i][0]) / 3;
            path += ` C${(pts[i][0] + h).toFixed(1)},${(pts[i][1] + t[i] * h).toFixed(1)} ${(pts[i + 1][0] - h).toFixed(1)},${(pts[i + 1][1] - t[i + 1] * h).toFixed(1)} ${pts[i + 1][0].toFixed(1)},${pts[i + 1][1].toFixed(1)}`;
        }
        return path;
    }

    // Mini glowing lantern dot (warm --accent for day/timer, cool --lunar for night).
    const dot = (cx, cy, r = 4.2, color = "var(--accent)", filterId = "hbloom") =>
        `<circle cx="${cx}" cy="${cy}" r="${(r * 2.4).toFixed(1)}" fill="${color}" opacity=".34" filter="url(#${filterId})"/><circle cx="${cx}" cy="${cy}" r="${r}" fill="${color}"/><circle cx="${cx}" cy="${cy}" r="${(r * 0.44).toFixed(1)}" fill="${ground}"/>`;

    const bloomDef = (id = "hbloom", sd = 2.8) =>
        `<filter id="${id}" x="-90%" y="-90%" width="280%" height="280%"><feGaussianBlur stdDeviation="${sd}"/></filter>`;

    const deg = (c) => `${c < 0 ? "−" : ""}${Math.abs(c)}°`;

    // Maps temperature onto a local [min..max] range bar (or weekly ramp color via Sky.ramp).
    function rangePct(val, lo, hi) {
        if (hi <= lo) return 50;
        return Math.max(4, Math.min(96, ((val - lo) / (hi - lo)) * 100));
    }

    window.HomeKit = { SCENARIOS, head, bottom, musicBar, soundBar, spline, dot, bloomDef, deg, rangePct, isDay, ground };
})();
