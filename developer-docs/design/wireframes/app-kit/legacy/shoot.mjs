// Renders wireframes to PNG with headless Chrome. From the repo root:
//   node developer-docs/design/wireframes/app-kit/legacy/shoot.mjs main/04-horizon-pages
// Names are <feature>/<NN-name>, found under drafts/, final/ or archive/; PNGs land beside the page.
import { spawn, execFileSync } from "node:child_process";
import { existsSync, mkdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const wireframes = join(here, "../..");
const root = join(wireframes, "../../..");
const PORT = 8765;
const BASE = `http://127.0.0.1:${PORT}/developer-docs/design/wireframes`;

const pages = (extra = []) => [
    ["00-states", "states", "", 300],
    ["01-home", "home"],
    ["02-home-empty", "home-empty"],
    ["03-home-day", "home-day", "&theme=day"],
    ["04-clock", "clock"],
    ["05-timer", "timer"],
    ["06-stopwatch", "stopwatch"],
    ["07-settings", "settings"],
    ...extra,
    ["09-spec-home", "home", "&spec"],
    ["10-spec-timer", "timer", "&spec"],
];

// iteration → [output subfolder, page file, canvas height, shot list]
const full = [...pages([["08-settings-wisp", "settings-wisp"]]), ["11-spec-settings", "settings", "&spec"], ["12-home-output", "home-output"]];
const weather = [
    ["01-weather", "weather"],
    ["02-weather-day", "weather", "&theme=day"],
    ["03-weather-alt", "weather-alt"],
    ["04-weather-stale", "weather-stale"],
    ["05-spec", "weather", "&spec"],
];
const skyline = [...weather.slice(0, 4), ["05-weather-edge", "weather-edge"], ["06-spec", "weather", "&spec"]];
const tiers = [
    ...skyline.slice(0, 5),
    ["07-weather-pick", "weather-pick"],
    ["08-weather-snow", "weather-snow"],
    ["09-weather-snow-day", "weather-snow", "&theme=day"],
    ["10-weather-freezing", "weather-freezing"],
    ["11-weather-fog", "weather-fog"],
    skyline[5],
];
const clock = [
    ["01-clock", "clock"],
    ["02-clock-day", "clock", "&theme=day"],
    ["03-clock-face", "clock-face"],
    ["04-timer", "timer"],
    ["05-timer-ready", "timer-ready"],
    ["06-stopwatch", "stopwatch"],
    ["07-stopwatch-day", "stopwatch", "&theme=day"],
    ["08-spec", "clock", "&spec"],
];
const clockDome = [
    ["01-clock", "clock"],
    ["02-clock-day", "clock", "&theme=day"],
    ["03-clock-face", "clock-face"],
    ["04-clock-night", "clock-night"],
    ["05-clock-noloc", "clock-noloc"],
    ["06-timer", "timer"],
    ["07-timer-ready", "timer-ready"],
    ["08-timer-edit", "timer-edit"],
    ["09-stopwatch", "stopwatch"],
    ["10-stopwatch-day", "stopwatch", "&theme=day"],
    ["11-stopwatch-lap1", "stopwatch-lap1"],
    ["12-spec", "clock", "&spec"],
];
const homeWidgets = [
    ["01-home", "home"],
    ["02-home-day", "home", "&theme=day"],
    ["03-home-night", "home-night"],
    ["04-home-analog", "home-analog"],
    ["05-home-snow", "home-snow"],
    ["06-spec", "home", "&spec"],
];
const homeMusic = [
    ["01-home", "home"],
    ["02-home-day", "home", "&theme=day"],
    ["03-home-smtc", "home-smtc"],
    ["04-home-analog", "home-analog"],
    ["05-spec", "home", "&spec"],
];
const homeSilkRibbon = [
    ["01-home", "home"],
    ["02-home-day", "home", "&theme=day"],
    ["03-home-smtc", "home-smtc"],
    ["04-home-volume", "home-volume"],
    ["05-home-idle", "home-idle"],
    ["06-home-idle-day", "home-idle", "&theme=day"],
    ["07-home-idle-output", "home-idle-output"],
    ["08-home-idle-plain", "home-idle-plain"],
    ["09-spec", "home", "&spec"],
    ["10-spec-idle", "home-idle", "&spec"],
];
const music = [
    ["01-music", "music"],
    ["02-music-day", "music", "&theme=day"],
    ["03-music-lyrics", "music-lyrics"],
    ["04-music-browse", "music-browse"],
    ["05-music-output", "music-output"],
    ["06-music-smtc", "music-smtc"],
    ["07-music-idle", "music-idle"],
    ["08-spec", "music", "&spec"],
];
const musicHybrid = [
    ["01-music", "music"],
    ["02-music-day", "music", "&theme=day"],
    ["03-music-lyrics", "music-lyrics"],
    ["04-music-browse", "music-browse"],
    ["05-music-output", "music-output"],
    ["06-music-smtc", "music-smtc"],
    ["07-music-idle", "music-idle"],
    ["09-spec", "music", "&spec"],
    ["10-spec-lyrics", "music-lyrics", "&spec"],
];
const finance = [
    ["01-finance", "finance"],
    ["02-finance-day", "finance", "&theme=day"],
    ["03-finance-detail", "finance-detail"],
    ["04-finance-crypto", "finance-crypto"],
    ["05-finance-customize", "finance-customize"],
    ["06-finance-stale", "finance-stale"],
    ["07-spec", "finance", "&spec"],
];
const financeR2 = [
    ["01-finance", "finance"],
    ["02-finance-day", "finance", "&theme=day"],
    ["03-finance-detail", "finance-detail"],
    ["04-finance-stocks", "finance-stocks"],
    ["05-finance-crypto", "finance-crypto"],
    ["06-finance-sentiment", "finance-sentiment"],
    ["07-finance-customize", "finance-customize"],
    ["08-finance-stale", "finance-stale"],
    ["09-spec", "finance", "&spec"],
];
const financeR3 = [
    ["01-finance", "finance"],
    ["02-finance-day", "finance", "&theme=day"],
    ["03-finance-detail", "finance-detail"],
    ["04-finance-search", "finance-search"],
    ["05-finance-stocks", "finance-stocks"],
    ["06-finance-crypto", "finance-crypto"],
    ["07-finance-sentiment", "finance-sentiment"],
    ["08-finance-edit", "finance-customize"],
    ["09-finance-edit-search", "finance-edit-search"],
    ["10-finance-offline", "finance-offline"],
    ["11-finance-unavailable", "finance-unavailable"],
    ["12-spec", "finance", "&spec"],
];
const spotifyLibrary = [
    ["01-shelf", "shelf"],
    ["02-shelf-day", "shelf", "&theme=day"],
    ["03-shelf-sort", "shelf-sort"],
    ["04-playlist", "playlist"],
    ["05-playlist-search", "playlist-search"],
    ["06-playlist-day", "playlist", "&theme=day"],
    ["07-spec-shelf", "shelf", "&spec"],
    ["08-spec-playlist", "playlist", "&spec"],
];
const spotifyOAuth = [
    ["01-flow-map", "flow-map", "", 700],
    ["02-connect-ready", "connect-ready", "", 540],
    ["03-connect-day", "connect-ready", "&theme=day", 540],
    ["04-connect-waiting", "connect-waiting", "", 540],
    ["16-connect-hint", "connect-hint", "", 540],
    ["05-browser-success", "browser-success", "", 660],
    ["06-browser-denied", "browser-denied", "", 660],
    ["07-connect-success", "connect-success", "", 540],
    ["08-byo-step1-guide", "byo-step1-guide", "", 540],
    ["09-byo-step2-paste", "byo-step2-paste", "", 540],
    ["10-error-timeout", "error-timeout", "", 540],
    ["11-runtime-ratelimit", "runtime-ratelimit", "", 640],
    ["12-runtime-expired", "runtime-expired", "", 640],
    ["13-settings-disconnected", "settings-disconnected", "", 640],
    ["14-settings-connected", "settings-connected", "", 680],
    ["15-spec-auth", "byo-step2-paste", "&spec", 640],
];
const pomodoro = [
    ["01-focus", "focus"],
    ["02-focus-day", "focus", "&theme=day"],
    ["03-break", "break"],
    ["04-ready", "ready"],
    ["05-custom", "custom"],
    ["06-spec", "focus", "&spec"],
];
const pomodoroHybrid = [
    ["01-pomo-focus", "pomo-focus"],
    ["02-pomo-focus-day", "pomo-focus", "&theme=day"],
    ["03-pomo-break", "pomo-break"],
    ["04-pomo-ready", "pomo-ready"],
    ["05-pomo-menu", "pomo-menu"],
    ["06-pomo-custom", "pomo-custom"],
    ["07-timer-ready", "timer-ready"],
    ["08-timer-edit", "timer-edit"],
    ["09-timer-running", "timer-running"],
    ["10-spec", "pomo-focus", "&spec"],
];
const system = [
    ["01-system", "system"],
    ["02-system-day", "system", "&theme=day"],
    ["03-system-hot", "system-hot"],
    ["04-system-storage", "system-storage"],
    ["05-system-nosensor", "system-nosensor"],
    ["06-spec", "system", "&spec"],
];
const systemViews = [...system.slice(0, 4), ["05-system-gpu", "system-gpu"], ["06-system-memory", "system-memory"], ["07-system-nosensor", "system-nosensor"], ["08-spec", "system", "&spec"]];
const systemHybrid = [
    ["01-overview", "overview"],
    ["02-overview-day", "overview", "&theme=day"],
    ["03-overview-hover", "overview-hover"],
    ["04-overview-hot", "overview-hot"],
    ["05-overview-full", "overview-full"],
    ["06-power-menu", "power-menu"],
    ["07-cpu", "cpu"],
    ["08-cpu-day", "cpu", "&theme=day"],
    ["09-cpu-hot", "cpu-hot"],
    ["10-cpu-performance", "power-performance"],
    ["11-gpu", "gpu"],
    ["12-gpu-hotdot", "gpu-hotdot"],
    ["13-memory", "memory"],
    ["14-nosensor", "nosensor"],
    ["15-tint-tide", "tint-tide", "&tint=tide"],
    ["16-tint-tide-cpu", "tint-tide-cpu", "&tint=tide"],
    ["17-tint-ember-hot", "tint-ember-hot", "&tint=ember"],
    ["18-spec-overview", "overview", "&spec"],
    ["19-spec-cpu", "cpu", "&spec"],
];
const systemConsent = [
    ["01-ask", "ask"],
    ["02-ask-day", "ask", "&theme=day"],
    ["03-waiting", "waiting"],
    ["04-done", "done"],
    ["05-declined", "declined"],
    ["06-settings", "settings"],
    ["07-settings-day", "settings", "&theme=day"],
    ["08-settings-other", "settings-other"],
    ["09-spec-ask", "ask", "&spec"],
];
const networkHybrid = [
    ["01-network", "network"],
    ["02-network-day", "network", "&theme=day"],
    ["03-busy", "busy"],
    ["04-no-internet", "nointernet"],
    ["05-ethernet", "ethernet"],
    ["06-speed-ready", "ready"],
    ["07-speed-testing", "testing"],
    ["08-speed-result", "result"],
    ["09-speed-day", "testing", "&theme=day"],
    ["10-spec-network", "network", "&spec"],
    ["11-spec-speed", "ready", "&spec"],
];
const network = [
    ["01-network", "network"],
    ["02-network-day", "network", "&theme=day"],
    ["03-busy", "busy"],
    ["04-testing", "testing"],
    ["05-result", "result"],
    ["06-no-internet", "nointernet"],
    ["07-ethernet", "ethernet"],
    ["08-spec", "network", "&spec"],
];
// Shared roles so the three Notes options compare row by row: [writing, format, find, organise, more].
const notes = ([writing, format, find, organise, more]) => [
    ["01-notes", "notes"],
    ["02-notes-day", "notes", "&theme=day"],
    ["03-writing", writing],
    ["04-format", format],
    ["05-find", find],
    ["06-organise", organise],
    ["07-more", more],
    ["08-empty", "empty"],
    ["09-spec", "notes", "&spec"],
];
const notesNotebook = notes(["typing", "style", "search", "menu", "checklist"]);
const notesBoard = notes(["open", "format", "filter", "card-menu", "drag"]);
const notesPage = notes(["typing", "style", "drawer-search", "drawer", "checklist"]);
const notesHybrid = [
    ["01-notes", "notes"],
    ["02-notes-day", "notes", "&theme=day"],
    ["03-page", "page"],
    ["04-writing", "writing"],
    ["05-format", "style"],
    ["06-find", "find"],
    ["07-ink", "filter"],
    ["08-board", "board"],
    ["09-arrange", "drag"],
    ["10-menu", "menu"],
    ["11-undo", "undo"],
    ["12-empty", "empty"],
    ["13-board-day", "board", "&theme=day"],
    ["14-spec", "notes", "&spec"],
    ["15-export", "export"],
    ["16-export-note", "exportmenu"],
    ["17-exported", "exported"],
    ["18-export-failed", "exportfail"],
    ["19-save-failed", "failed"],
    ["20-export-day", "export", "&theme=day"],
];

const iterations = {
    "notes/04-lantern-notes": [["", "notes.html", 920, notesHybrid]],
    "notes/01-lantern-notebook": [["", "notebook.html", 860, notesNotebook]],
    "notes/02-sticky-board": [["", "board.html", 860, notesBoard]],
    "notes/03-quiet-page": [["", "page.html", 860, notesPage]],
    "system/09-tide-dial": [["", "network.html", 680, networkHybrid]],
    "system/06-twin-tide": [["", "tide.html", 680, network]],
    "system/07-speed-dial": [["", "dial.html", 680, network]],
    "system/08-path-line": [["", "path.html", 680, network]],
    "system/05-sensor-consent": [["", "consent.html", 680, systemConsent]],
    "system/04-lantern-overview": [["", "overview.html", 680, systemHybrid]],
    "system/01-lantern-dials": [["", "dials.html", 640, systemViews]],
    "system/02-vitals-ledger": [["", "ledger.html", 640, systemViews]],
    "system/03-anchor-tiers": [["", "tiers.html", 640, systemViews]],
    "pomodoro/04-lantern-pomodoro": [["", "pomodoro.html", 700, pomodoroHybrid]],
    "pomodoro/01-lantern-chain": [["", "chain.html", 700, pomodoro]],
    "pomodoro/02-ember-beads": [["", "beads.html", 700, pomodoro]],
    "pomodoro/03-horizon-arc": [["", "arc.html", 700, pomodoro]],
    "spotify/01-oauth-flow": [["", "oauth.html", 640, spotifyOAuth]],
    "spotify-library/01-drift-rail": [["", "library.html", 600, spotifyLibrary]],
    "spotify-library/02-lantern-grid": [["", "library.html", 600, spotifyLibrary]],
    "spotify-library/03-cover-ledger": [["", "library.html", 600, spotifyLibrary]],
    "finance/05-lantern-ledger": [["", "ledger.html", 710, financeR3]],
    "finance/04-lantern-ledger": [["", "ledger.html", 710, financeR2]],
    "finance/01-lantern-ledger": [["", "ledger.html", 710, finance]],
    "finance/02-horizon-tape": [["", "tape.html", 720, finance]],
    "finance/03-market-observatory": [["", "observatory.html", 710, finance]],
    "music/04-silk-hearth": [["", "hearth.html", 680, musicHybrid]],
    "music/01-hearth-stage": [["", "hearth.html", 680, music]],
    "music/02-split-alcoves": [["", "alcoves.html", 680, music]],
    "music/03-lantern-resonance": [["", "resonance.html", 680, music]],
    "home/05-silk-ribbon": [["", "ribbon.html", 580, homeSilkRibbon]],
    "home/06-hearth-console": [["", "console.html", 580, homeMusic]],
    "home/07-woven-hearth": [["", "woven.html", 590, homeMusic]],
    "home/04-celestial-alcoves": [["", "alcoves.html", 580, homeWidgets]],
    "home/01-painted-alcoves": [["", "alcoves.html", 580, homeWidgets]],
    "home/02-shared-horizon": [["", "horizon.html", 580, homeWidgets]],
    "home/03-celestial-instruments": [["", "instruments.html", 580, homeWidgets]],
    "clock/01-dayline": [["", "dayline.html", 700, clock]],
    "clock/02-lantern-dial": [["", "dial.html", 700, clock]],
    "clock/03-sky-dome": [["", "dome.html", 700, clockDome]],
    "weather/01-capsules": [["", "capsules.html", 640, weather]],
    "weather/02-ledger": [["", "ledger.html", 780, weather]],
    "weather/03-skyline": [["", "skyline.html", 680, weather]],
    "weather/04-skyline-tiers": [["", "tiers.html", 760, tiers]],
    "weather/05-skyline-ranges": [["", "ranges.html", 800, skyline]],
    "weather/06-skyline-track": [["", "track.html", 740, skyline]],
    "main/04-horizon-pages": [["", "horizon.html", 600, full]],
    "main/05-vertical-pages": [["", "vertical.html", 720, full]],
};

const target = process.argv[2];
if (!iterations[target]) {
    console.error(`Name an iteration: ${Object.keys(iterations).join(", ")}`);
    process.exit(1);
}
const where = ["drafts", "final", "archive"].map((stage) => `${stage}/${target}`).find((p) => existsSync(join(wireframes, p)));

const server = spawn("python3", ["-m", "http.server", String(PORT), "--bind", "127.0.0.1"], { cwd: root, stdio: "ignore" });
await new Promise((r) => setTimeout(r, 700));
try {
    for (const [sub, file, height, list] of iterations[target]) {
        const dir = join(wireframes, where, sub);
        mkdirSync(dir, { recursive: true });
        for (const [name, page, extra = "", h = height] of list) {
            execFileSync("google-chrome", [
                "--headless=new",
                "--disable-gpu",
                "--hide-scrollbars",
                "--force-device-scale-factor=2",
                `--window-size=1280,${h}`,
                "--virtual-time-budget=4000",
                `--screenshot=${join(dir, name + ".png")}`,
                `${BASE}/${where}/${file}?page=${page}${extra}`,
            ], { stdio: "ignore" });
            console.log(join(where, sub, name + ".png"));
        }
    }
} finally {
    server.kill();
}
