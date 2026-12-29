// Shared Finance wireframe kit: 5-tab header, Finance icons, market dataset (Stocks, Crypto, Gold, Bonds),
// Flip-Up rolling price odometer renderer, luminous TradingView/Wisp horizon & candle charts, and sparklines.
(function () {
    const { icon: kitIcon, wisp, theme } = Kit;
    const isDay = theme === "day";

    const EXTRA = {
        finance: '<path d="M4 16.5 9.2 11.3 12.8 14.8 19.5 7.5"/><path d="M15.5 7.5h4v4"/>',
        arrowUp: '<path d="M12 17V7M7.5 11.5 12 7l4.5 4.5"/>',
        arrowDown: '<path d="M12 7v10M7.5 12.5 12 17l4.5-4.5"/>',
        back: '<path d="M15 6l-6 6 6 6"/>',
        expand: '<path d="M14.5 4.5h5v5M9.5 19.5h-5v-5M19.5 4.5 13.5 10.5M4.5 19.5l6-6"/>',
        pinFill:
            '<path d="M12 17v4M7 13h10l-1.3-3.5V5.5h1.3V4H7v1.5h1.3v4z" fill="currentColor" stroke-linejoin="round"/>',
        pinLine: '<path d="M12 17v4M7.5 13h9l-1.2-3.5V5.5h1.2V4h-9v1.5h1.2v4z"/>',
        search: '<circle cx="11" cy="11" r="6"/><path d="m19.5 19.5-3.8-3.8"/>',
        candle: '<path d="M7 5v14M17 5v14"/><rect x="5" y="8" width="4" height="6" rx="1" fill="currentColor"/><rect x="15" y="9" width="4" height="5" rx="1"/>',
        lineChart: '<path d="M4 15.5c2.8-1 4-6.5 6.8-6.5s3.5 4 6.2 2.5L20 8"/>',
        stocks: '<path d="M4 18h16M6.5 14v-3M10.5 14V8M14.5 14v-4.5M18.5 14V6"/>',
        crypto: '<polygon points="12,3.5 19,12 12,20.5 5,12"/><path d="M5 12l7 3 7-3"/>',
        metal: '<path d="M5.5 16.5h13l-2-7h-9zM8.5 9.5l1.5-3h4l1.5 3"/>',
        bond: '<rect x="4.5" y="5.5" width="15" height="13" rx="2.5"/><path d="M8 10h8M8 14h5"/>',
        grip: '<circle cx="9" cy="8" r="1" fill="currentColor" stroke="none"/><circle cx="15" cy="8" r="1" fill="currentColor" stroke="none"/><circle cx="9" cy="12" r="1" fill="currentColor" stroke="none"/><circle cx="15" cy="12" r="1" fill="currentColor" stroke="none"/><circle cx="9" cy="16" r="1" fill="currentColor" stroke="none"/><circle cx="15" cy="16" r="1" fill="currentColor" stroke="none"/>',
        refresh: '<path d="M19 12a7 7 0 1 1-2.1-5"/><path d="M19 4v3.5h-3.5"/>',
        retry: '<path d="M20 12a8 8 0 1 1-2.3-5.6"/><path d="M20 4.5v4h-4"/>',
        history: '<path d="M4.5 12a7.5 7.5 0 1 0 2.2-5.3L4.5 9"/><path d="M4.5 4.8V9h4.2"/><path d="M12 8.2V12l2.6 1.5"/>',
        sentiment: '<path d="M5 16a7 7 0 0 1 14 0"/><path d="M12 16l3.2-4.2"/><circle cx="12" cy="16" r="1.2" fill="currentColor" stroke="none"/>',
        x: '<path d="m7 7 10 10M17 7 7 17"/>',
        starFill: '<path d="m12 4.5 2.2 4.6 5 .7-3.6 3.5.9 5-4.5-2.4-4.5 2.4.9-5-3.6-3.5 5-.7z" fill="currentColor"/>',
        pinOff: '<path d="M12 17v4M7.5 13h9l-1.2-3.5V5.5h1.2V4h-9v1.5h1.2v4z"/><path d="M4 4l16 16"/>',
        reorder: '<path d="M4.5 7h9M4.5 12h9M4.5 17h9"/><path d="M17.5 5.5v13M15.5 7.5l2-2 2 2M15.5 16.5l2 2 2-2"/>',
        wifiOff: '<path d="M4 4l16 16M8.5 16.5a5 5 0 0 1 7 0M5 13a10 10 0 0 1 5-2.7M19 13a10 10 0 0 0-2.4-1.7M12 19.5h.01"/>',
        starLine: '<path d="m12 4.5 2.2 4.6 5 .7-3.6 3.5.9 5-4.5-2.4-4.5 2.4.9-5-3.6-3.5 5-.7z"/>',
    };

    function icon(name, size = 18) {
        if (EXTRA[name]) {
            return `<svg class="icon" width="${size}" height="${size}" viewBox="0 0 24 24" aria-hidden="true">${EXTRA[name]}</svg>`;
        }
        return kitIcon(name, size);
    }

    // 5-tab corner pill: Home, Clock, Weather, Music, Finance (fits cleanly left of Wisp).
    const PAGES = [
        ["home", "Home"],
        ["clock", "Clock"],
        ["partly", "Weather"],
        ["music", "Music"],
        ["finance", "Finance"],
    ];
    const corners = (active = "Finance") => Shell.corners(active, PAGES);

    const head = (pose = "neutral", gaze = { gazeY: 0.7 }) =>
        corners("Finance") + `<div class="fin-top"><div data-spec="Wisp · {h}px">${wisp(pose, 64, gaze)}</div></div>`;

    // Shared realistic multi-market pinned portfolio (Stocks, Crypto, Gold, Bonds) for 1:1 comparison across all 3 drafts.
    const ASSETS = [
        {
            symbol: "NVDA",
            name: "NVIDIA",
            market: "stock",
            marketLabel: "Stock",
            exchange: "NASDAQ",
            session: "Market open",
            currency: "$",
            price: "142.84",
            prev: 139.38,
            delta: "+3.46",
            pct: "+2.48%",
            up: true,
            flip: { prefix: "142.8", old: "1", next: "4", dir: "up" },
            spark: [139.2, 139.6, 139.1, 140.2, 140.8, 140.3, 141.4, 141.9, 141.6, 142.1, 142.5, 142.3, 142.84],
            series: [
                139.6, 139.35, 139.8, 139.2, 139.5, 140.1, 140.45, 140.2, 140.85, 141.1, 140.75, 141.3, 141.7,
                141.55, 142.05, 142.4, 142.15, 142.5, 142.92, 142.65, 142.84,
            ],
            times: ["9:30", "10:30", "11:30", "12:30", "1:30", "2:30"],
            stats: [
                ["Open", "$139.60"],
                ["Day High", "$143.18"],
                ["Day Low", "$138.95"],
                ["Volume", "42.8M"],
                ["Mkt Cap", "$3.51T"],
            ],
        },
        {
            symbol: "BTC",
            name: "Bitcoin",
            market: "crypto",
            marketLabel: "Crypto",
            exchange: "USD",
            session: "24/7 Live",
            currency: "$",
            price: "96,428",
            prev: 93494,
            delta: "+2,934",
            pct: "+3.14%",
            up: true,
            flip: { prefix: "96,42", old: "5", next: "8", dir: "up" },
            spark: [93400, 93800, 93620, 94150, 94680, 94390, 95120, 95600, 95480, 95910, 96240, 96120, 96428],
            series: [
                93520, 93780, 93410, 93950, 94240, 94080, 94620, 94890, 94710, 95140, 95480, 95320, 95820,
                96120, 95890, 96250, 96680, 96340, 96510, 96290, 96428,
            ],
            times: ["00:00", "04:00", "08:00", "12:00", "16:00", "Now"],
            stats: [
                ["24h High", "$97,180"],
                ["24h Low", "$93,210"],
                ["24h Vol", "$48.6B"],
                ["Dominance", "58.4%"],
                ["Mkt Cap", "$1.91T"],
            ],
        },
        {
            symbol: "AAPL",
            name: "Apple",
            market: "stock",
            marketLabel: "Stock",
            exchange: "NASDAQ",
            session: "Market open",
            currency: "$",
            price: "234.18",
            prev: 232.23,
            delta: "+1.95",
            pct: "+0.84%",
            up: true,
            flip: null,
            spark: [232.4, 232.1, 232.8, 233.1, 232.9, 233.5, 233.4, 233.9, 233.6, 234.0, 233.85, 234.18],
            series: [
                232.4, 232.15, 232.5, 232.85, 232.7, 233.1, 233.25, 233.0, 233.4, 233.6, 233.45, 233.75, 233.9,
                233.7, 234.05, 234.28, 234.02, 234.18,
            ],
            times: ["9:30", "10:30", "11:30", "12:30", "1:30", "2:30"],
            stats: [
                ["Open", "$232.40"],
                ["Day High", "$234.62"],
                ["Day Low", "$231.90"],
                ["Volume", "38.2M"],
                ["Mkt Cap", "$3.56T"],
            ],
        },
        {
            symbol: "ETH",
            name: "Ethereum",
            market: "crypto",
            marketLabel: "Crypto",
            exchange: "USD",
            session: "24/7 Live",
            currency: "$",
            price: "3,412.50",
            prev: 3437.25,
            delta: "−24.75",
            pct: "−0.72%",
            up: false,
            flip: { prefix: "3,412.", old: "8", next: "5", suffix: "0", dir: "down" },
            spark: [3442, 3451, 3440, 3432, 3438, 3429, 3420, 3425, 3418, 3415, 3419, 3412.5],
            series: [
                3440, 3448, 3452, 3441, 3435, 3439, 3431, 3426, 3430, 3422, 3418, 3424, 3419, 3415, 3420, 3414,
                3412.5,
            ],
            times: ["00:00", "04:00", "08:00", "12:00", "16:00", "Now"],
            stats: [
                ["24h High", "$3,468"],
                ["24h Low", "$3,380"],
                ["24h Vol", "$19.4B"],
                ["Gas", "12 gwei"],
                ["Mkt Cap", "$411B"],
            ],
        },
        {
            symbol: "XAU",
            name: "Gold Spot",
            market: "metal",
            marketLabel: "Gold",
            exchange: "XAU/USD",
            session: "Spot · Live",
            currency: "$",
            price: "2,684.50",
            prev: 2673.55,
            delta: "+10.95",
            pct: "+0.41%",
            up: true,
            flip: null,
            spark: [2673, 2675, 2674, 2678, 2677, 2680, 2682, 2681, 2683, 2685, 2683.8, 2684.5],
            series: [
                2673.6, 2675.2, 2674.8, 2677.1, 2676.4, 2678.9, 2680.2, 2679.5, 2681.8, 2683.1, 2682.4, 2684.9,
                2683.8, 2684.5,
            ],
            times: ["00:00", "04:00", "08:00", "12:00", "16:00", "Now"],
            stats: [
                ["Open", "$2,673.55"],
                ["High", "$2,692.10"],
                ["Low", "$2,668.40"],
                ["Unit", "1 troy oz"],
                ["Session", "Spot"],
            ],
        },
        {
            symbol: "US10Y",
            name: "10Y Treasury",
            market: "bond",
            marketLabel: "Bond",
            exchange: "Yield",
            session: "Bond desk",
            currency: "",
            suffixUnit: "%",
            price: "4.185",
            prev: 4.217,
            delta: "−0.032",
            pct: "−0.76%",
            up: false,
            flip: null,
            spark: [4.22, 4.225, 4.218, 4.212, 4.215, 4.205, 4.198, 4.202, 4.194, 4.19, 4.188, 4.185],
            series: [4.217, 4.224, 4.221, 4.215, 4.219, 4.211, 4.206, 4.209, 4.201, 4.196, 4.192, 4.189, 4.185],
            times: ["9:30", "10:30", "11:30", "12:30", "1:30", "2:30"],
            stats: [
                ["Prev", "4.217%"],
                ["High", "4.231%"],
                ["Low", "4.172%"],
                ["2Y / 10Y", "+0.14%"],
                ["Maturity", "10 Year"],
            ],
        },
    ];

    const CATALOG = [
        { symbol: "MSFT", name: "Microsoft", market: "stock", marketLabel: "Stock", price: "$428.60", pct: "+1.12%", up: true, pinned: false },
        { symbol: "SOL", name: "Solana", market: "crypto", marketLabel: "Crypto", price: "$238.40", pct: "+4.82%", up: true, pinned: false },
        { symbol: "XAG", name: "Silver Spot", market: "metal", marketLabel: "Metal", price: "$31.42", pct: "+0.68%", up: true, pinned: false },
        { symbol: "US2Y", name: "2Y Treasury", market: "bond", marketLabel: "Bond", price: "4.045%", pct: "−0.44%", up: false, pinned: false },
        { symbol: "SPY", name: "S&P 500 ETF", market: "stock", marketLabel: "ETF", price: "$602.14", pct: "+0.61%", up: true, pinned: false },
    ];

    const MACRO = {
        sp500: { label: "S&P 500", val: "6,032.40", pct: "+0.62%", up: true },
        nasdaq: { label: "NASDAQ", val: "19,248.10", pct: "+1.14%", up: true },
        btcDom: { label: "BTC Dom", val: "58.4%", pct: "+0.3%", up: true },
        gold: { label: "Gold", val: "$2,684", pct: "+0.41%", up: true },
        us10y: { label: "US 10Y", val: "4.185%", pct: "−3.2 bp", up: false },
    };

    const EXTRA_ASSETS = [
        {
            symbol: "SOL",
            name: "Solana",
            market: "crypto",
            marketLabel: "Crypto",
            exchange: "USD",
            session: "24/7 Live",
            currency: "$",
            price: "238.40",
            prev: 227.4,
            delta: "+11.00",
            pct: "+4.82%",
            up: true,
            flip: { prefix: "238.", old: "1", next: "4", suffix: "0", dir: "up" },
            spark: [227, 229, 228, 231, 233, 232, 235, 236, 235.5, 237, 238.4],
            series: [
                227.4, 228.8, 228.1, 230.2, 231.9, 230.8, 232.6, 234.1, 233.2, 235.0, 236.2, 235.4, 237.1, 237.8, 236.9,
                238.4,
            ],
            times: ["00:00", "04:00", "08:00", "12:00", "16:00", "Now"],
            stats: [
                ["24h High", "$241.20"],
                ["24h Low", "$225.80"],
                ["24h Vol", "$7.9B"],
                ["TPS", "3,420"],
                ["Mkt Cap", "$113B"],
            ],
        },
        {
            symbol: "MSFT",
            name: "Microsoft",
            market: "stock",
            marketLabel: "Stock",
            exchange: "NASDAQ",
            session: "Market open",
            currency: "$",
            price: "428.60",
            prev: 423.85,
            delta: "+4.75",
            pct: "+1.12%",
            up: true,
            flip: { prefix: "428.", old: "5", next: "6", suffix: "0", dir: "up" },
            spark: [423.8, 424.5, 424.1, 425.2, 426.0, 425.6, 426.8, 427.4, 427.1, 428.1, 428.6],
            series: [
                423.9, 424.4, 424.0, 424.9, 425.5, 425.1, 426.0, 426.6, 426.2, 427.1, 427.5, 427.2, 427.9, 428.3, 428.0,
                428.6,
            ],
            times: ["9:30", "10:30", "11:30", "12:30", "1:30", "2:30"],
            stats: [
                ["Open", "$424.10"],
                ["High", "$429.40"],
                ["Low", "$423.25"],
                ["Volume", "18.6M"],
                ["Mkt Cap", "$3.19T"],
            ],
        },
        {
            symbol: "TSLA",
            name: "Tesla",
            market: "stock",
            marketLabel: "Stock",
            exchange: "NASDAQ",
            session: "Market open",
            currency: "$",
            price: "348.20",
            prev: 353.8,
            delta: "−5.60",
            pct: "−1.58%",
            up: false,
            flip: null,
            spark: [354, 353.2, 354.5, 352.1, 351.4, 352.0, 350.3, 349.5, 350.1, 348.9, 348.2],
            series: [353.8, 354.1, 352.9, 351.8, 352.4, 351.0, 350.2, 350.8, 349.6, 349.1, 348.7, 348.2],
            times: ["9:30", "10:30", "11:30", "12:30", "1:30", "2:30"],
            stats: [
                ["Open", "$353.40"],
                ["High", "$355.10"],
                ["Low", "$346.90"],
                ["Volume", "54.1M"],
                ["Mkt Cap", "$1.11T"],
            ],
        },
        {
            symbol: "LINK",
            name: "Chainlink",
            market: "crypto",
            marketLabel: "Crypto",
            exchange: "USD",
            session: "24/7 Live",
            currency: "$",
            price: "24.82",
            prev: 23.96,
            delta: "+0.86",
            pct: "+3.59%",
            up: true,
            flip: null,
            spark: [23.9, 24.1, 24.0, 24.25, 24.4, 24.3, 24.55, 24.62, 24.58, 24.74, 24.82],
            series: [23.96, 24.1, 24.05, 24.28, 24.35, 24.22, 24.48, 24.6, 24.55, 24.71, 24.82],
            times: ["00:00", "04:00", "08:00", "12:00", "16:00", "Now"],
            stats: [
                ["24h High", "$25.10"],
                ["24h Low", "$23.75"],
                ["24h Vol", "$1.4B"],
                ["Staked", "40.8M"],
                ["Mkt Cap", "$15.6B"],
            ],
        },
    ];

    const ALL_ASSETS = [...ASSETS, ...EXTRA_ASSETS];
    const bySymbol = (sym) => ALL_ASSETS.find((a) => a.symbol === sym) || ASSETS[0];

    // Bespoke recognizable brand & asset vector marks harmonized for Twilight & Daylight glass.
    const LOGOS = {
        NVDA: {
            tone: isDay ? "#4d8a14" : "#86d46b",
            ink: isDay ? "#3d730a" : "#9fe386",
            svg: '<path d="M5.2 12.2c1.6-2.8 4.4-4.5 7.7-4.5 2.4 0 4.5.9 6.1 2.4-1.3 2.5-3.9 4.2-7 4.2-2.2 0-4.1-.8-5.4-2.1" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round"/><path d="M9.1 12.1c.9-1.3 2.3-2.1 3.9-2.1 1.3 0 2.4.5 3.3 1.3-.8 1.2-2.2 2-3.8 2-1.1 0-2.1-.4-2.9-1.1" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/><circle cx="12.7" cy="11.8" r="1.15" fill="currentColor"/>',
        },
        BTC: {
            tone: isDay ? "#c96e08" : "#f7a948",
            ink: isDay ? "#a65400" : "#ffc06a",
            svg: '<path d="M10.4 5.5v13M13.2 5.5v13M8.4 7.6h5.5a2.35 2.35 0 0 1 0 4.7H8.4M8.4 12.3h6.1a2.45 2.45 0 0 1 0 4.9H8.4" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"/>',
        },
        AAPL: {
            tone: isDay ? "#5a6472" : "#cfd8e6",
            ink: isDay ? "#323a46" : "#eef2f8",
            svg: '<path d="M12.3 7.6c.4-1.3 1.4-2.2 2.6-2.4-.1 1.3-.9 2.3-2.1 2.6-.2 0-.4.1-.5-.2Z" fill="currentColor"/><path d="M15.6 12.2c0-1.4.9-2.2 1.7-2.6-.8-1.1-2-1.4-3-1.4-1.1 0-1.9.6-2.4.6s-1.2-.6-2.1-.6c-1.5 0-3 1.2-3 3.7 0 2.5 1.5 5.6 3.1 5.6.8 0 1.2-.5 2.1-.5s1.2.5 2.1.5c1.3 0 2.4-2 2.8-3.2-1.1-.5-1.3-1.5-1.3-2.1Z" fill="currentColor"/>',
        },
        ETH: {
            tone: isDay ? "#5258b5" : "#a8b2ff",
            ink: isDay ? "#4449a3" : "#c4cbff",
            svg: '<polygon points="12,4.4 17.2,12.2 12,15.1 6.8,12.2" fill="currentColor" opacity=".88"/><polygon points="12,16.5 17.2,13.6 12,19.8 6.8,13.6" fill="currentColor" opacity=".62"/>',
        },
        SOL: {
            tone: isDay ? "#4d78b0" : "#80dfc8",
            ink: isDay ? "#266e66" : "#8ae8d0",
            svg: '<path d="M7.6 8.3h9.6l-1.5 1.9H6.1l1.5-1.9ZM6.1 11.4h9.6l1.5 1.9H7.6l-1.5-1.9ZM7.6 14.5h9.6l-1.5 1.9H6.1l1.5-1.9Z" fill="currentColor"/>',
        },
        MSFT: {
            tone: isDay ? "#4677ad" : "#8abef2",
            ink: isDay ? "#2e5e94" : "#a7d2fa",
            svg: '<rect x="6.5" y="6.5" width="4.8" height="4.8" rx="1" fill="currentColor" opacity=".95"/><rect x="12.7" y="6.5" width="4.8" height="4.8" rx="1" fill="currentColor" opacity=".78"/><rect x="6.5" y="12.7" width="4.8" height="4.8" rx="1" fill="currentColor" opacity=".72"/><rect x="12.7" y="12.7" width="4.8" height="4.8" rx="1" fill="currentColor" opacity=".56"/>',
        },
        TSLA: {
            tone: isDay ? "#b84444" : "#ea8d8d",
            ink: isDay ? "#a33333" : "#f2a4a4",
            svg: '<path d="M5.8 8.2c2.1-.9 4.2-1.3 6.2-1.3s4.1.4 6.2 1.3l-.6 1.2c-1.8-.6-3.7-.9-5.6-.9s-3.8.3-5.6.9l-.6-1.2Z" fill="currentColor"/><path d="M9.6 10.2h4.8L12 18.2l-2.4-8Z" fill="currentColor"/>',
        },
        LINK: {
            tone: isDay ? "#3c62b8" : "#85abff",
            ink: isDay ? "#2c4fa0" : "#a3c0ff",
            svg: '<polygon points="12,5 17.8,8.4 17.8,15.6 12,19 6.2,15.6 6.2,8.4" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linejoin="round"/>',
        },
        XAU: {
            tone: isDay ? "#a86408" : "#ffc98a",
            ink: isDay ? "#965400" : "#ffd69e",
            svg: '<path d="M6.4 15.8h11.2l-1.5-4.4H7.9l-1.5 4.4Z" fill="currentColor" opacity=".88"/><path d="M8.8 10.2h6.4l-1.1-2.8H9.9l-1.1 2.8Z" fill="currentColor" opacity=".58"/>',
        },
        XAG: {
            tone: isDay ? "#677385" : "#c5d1e0",
            ink: isDay ? "#4d596b" : "#dce4f0",
            svg: '<path d="M6.4 15.8h11.2l-1.5-4.4H7.9l-1.5 4.4Z" fill="currentColor" opacity=".82"/><path d="M8.8 10.2h6.4l-1.1-2.8H9.9l-1.1 2.8Z" fill="currentColor" opacity=".5"/>',
        },
        US10Y: {
            tone: isDay ? "#48638c" : "#9fb4d8",
            ink: isDay ? "#3c547a" : "#b8cbe8",
            svg: '<path d="M6.2 9.4 12 6.2l5.8 3.2H6.2Z" fill="currentColor" opacity=".88"/><path d="M8.2 11v4.4M12 11v4.4M15.8 11v4.4M6.5 17h11" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/>',
        },
        US2Y: {
            tone: isDay ? "#48638c" : "#9fb4d8",
            ink: isDay ? "#3c547a" : "#b8cbe8",
            svg: '<path d="M6.2 9.4 12 6.2l5.8 3.2H6.2Z" fill="currentColor" opacity=".82"/><path d="M8.5 11v4.4M15.5 11v4.4M6.5 17h11" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/>',
        },
        SPY: {
            tone: isDay ? "#2d7c5c" : "#7dd4a8",
            ink: isDay ? "#1f684a" : "#9be3be",
            svg: '<path d="M6.5 15.5 10.2 11.8 12.8 14 17.5 8.5" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"/><path d="M14.3 8.5h3.2v3.2" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"/>',
        },
    };

    function assetLogo(symbol, market = "stock", size = 24) {
        const entry = LOGOS[symbol];
        const inner = Math.round(size * 0.72);
        if (entry) {
            return `<span class="asset-badge" style="width:${size}px;height:${size}px;--badge-tone:${entry.tone};--badge-ink:${entry.ink}" aria-hidden="true"><svg width="${inner}" height="${inner}" viewBox="0 0 24 24">${entry.svg}</svg></span>`;
        }
        const tone =
            market === "crypto"
                ? "var(--fin-crypto)"
                : market === "metal"
                  ? "var(--fin-gold)"
                  : market === "bond"
                    ? "var(--fin-bond)"
                    : "var(--ink-soft)";
        const mono = symbol.slice(0, 2);
        return `<span class="asset-badge" style="width:${size}px;height:${size}px;--badge-tone:${tone};--badge-ink:${tone};font:600 ${Math.round(size * 0.36)}px/1 var(--font-display)" aria-hidden="true">${mono}</span>`;
    }

    // Placeholder Sentiment & News dataset (functionality wired in a future milestone).
    const SENTIMENT = {
        score: 68,
        label: "Greed",
        delta: "+4 vs yesterday",
        equities: { label: "Equities", score: 64, mood: "Greed" },
        crypto: { label: "Crypto", score: 74, mood: "Greed" },
        history: [
            ["Yesterday", "64"],
            ["Last week", "57"],
            ["VIX", "13.8 · Calm"],
        ],
    };

    const NEWS = [
        {
            source: "Reuters",
            time: "12m ago",
            tag: "NVDA",
            market: "stock",
            mood: "up",
            moodLabel: "Bullish",
            title: "AI data-center demand lifts NVIDIA outlook ahead of next quarter",
        },
        {
            source: "CoinDesk",
            time: "28m ago",
            tag: "BTC",
            market: "crypto",
            mood: "up",
            moodLabel: "Bullish",
            title: "Spot Bitcoin inflows top $620M as dominance climbs to 58.4%",
        },
        {
            source: "Bloomberg",
            time: "44m ago",
            tag: "AAPL",
            market: "stock",
            mood: "flat",
            moodLabel: "Neutral",
            title: "Apple supply chain holds steady ahead of spring hardware refresh",
        },
        {
            source: "WSJ",
            time: "1h ago",
            tag: "US10Y",
            market: "bond",
            mood: "flat",
            moodLabel: "Neutral",
            title: "Treasury yields ease slightly after steady services inflation print",
        },
    ];

    // Renders a crisp tabular price with an optional mid-flip upward rolling digit aperture.
    function flipPrice(asset, opts = {}) {
        const { size = 18, showFlip = true, weight = 500, spec = "" } = opts;
        const cur = asset.currency ? `<span class="fp-cur">${asset.currency}</span>` : "";
        const unit = asset.suffixUnit ? `<span class="fp-dec">${asset.suffixUnit}</span>` : "";
        const specAttr = spec ? ` data-spec="${spec}"` : "";
        if (showFlip && asset.flip) {
            const f = asset.flip;
            const cls = f.dir === "up" ? "is-up" : "is-down";
            const suf = f.suffix ? `<span class="fp-dec">${f.suffix}</span>` : "";
            return `<span class="flip-price" style="font-size:${size}px;font-weight:${weight}"${specAttr}>${cur}${f.prefix}<span class="flip-slot ${cls}"><span class="fp-old">${f.old}</span><span class="fp-new">${f.next}</span></span>${suf}${unit}</span>`;
        }
        return `<span class="flip-price" style="font-size:${size}px;font-weight:${weight}"${specAttr}>${cur}${asset.price}${unit}</span>`;
    }

    function toneFor(asset) {
        if (asset.market === "metal") return "var(--fin-gold)";
        if (asset.market === "bond") return "var(--fin-bond)";
        return asset.up ? "var(--fin-up)" : "var(--fin-down)";
    }

    // Smooth SVG sparkline with soft gradient mist & lantern endpoint.
    let svgUid = 0;
    function sparkline(points, opts = {}) {
        const { w = 88, h = 28, tone = "var(--fin-up)", baseline = null, dot = true, pad = 3 } = opts;
        const id = `sp-${++svgUid}`;
        const min = Math.min(...points, baseline ?? Infinity);
        const max = Math.max(...points, baseline ?? -Infinity);
        const span = max - min || 1;
        const xs = points.map((_, i) => pad + (i / (points.length - 1)) * (w - pad * 2));
        const ys = points.map((v) => h - pad - ((v - min) / span) * (h - pad * 2));

        let d = `M ${xs[0].toFixed(1)} ${ys[0].toFixed(1)}`;
        for (let i = 1; i < xs.length; i++) {
            const mx = ((xs[i - 1] + xs[i]) / 2).toFixed(1);
            const my = ((ys[i - 1] + ys[i]) / 2).toFixed(1);
            d += ` Q ${xs[i - 1].toFixed(1)} ${ys[i - 1].toFixed(1)} ${mx} ${my}`;
        }
        const lx = xs[xs.length - 1];
        const ly = ys[ys.length - 1];
        d += ` L ${lx.toFixed(1)} ${ly.toFixed(1)}`;
        const area = `${d} L ${lx.toFixed(1)} ${h} L ${xs[0].toFixed(1)} ${h} Z`;
        const baseY = baseline != null ? h - pad - ((baseline - min) / span) * (h - pad * 2) : null;

        return `<svg viewBox="0 0 ${w} ${h}" width="${w}" height="${h}" style="display:block;overflow:visible" aria-hidden="true">
            <defs>
                <linearGradient id="${id}-g" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0" stop-color="${tone}" stop-opacity="${isDay ? 0.2 : 0.24}"/>
                    <stop offset="1" stop-color="${tone}" stop-opacity="0"/>
                </linearGradient>
            </defs>
            ${
                baseY !== null
                    ? `<line x1="${pad}" y1="${baseY.toFixed(1)}" x2="${w - pad}" y2="${baseY.toFixed(1)}" stroke="var(--ink-muted)" stroke-opacity=".22" stroke-width="1" stroke-dasharray="2 2.5"/>`
                    : ""
            }
            <path d="${area}" fill="url(#${id}-g)"/>
            <path d="${d}" fill="none" stroke="${tone}" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round"/>
            ${
                dot
                    ? `<circle cx="${lx.toFixed(1)}" cy="${ly.toFixed(1)}" r="4.5" fill="${tone}" opacity=".26"/>
                       <circle cx="${lx.toFixed(1)}" cy="${ly.toFixed(1)}" r="2.2" fill="${tone}"/>`
                    : ""
            }
        </svg>`;
    }

    // Luminous TradingView + Wisp SkyChart hybrid chart (supports smooth line/area OR quiet candlesticks).
    function marketChart(asset, opts = {}) {
        const {
            w = 656,
            h = 136,
            mode = "line",
            rail = true,
            scrubIndex = null,
            showTimes = true,
            endpointDot = true,
            scrubDot = true,
            liveGuide = false,
            highlightScrubCandle = false,
            railPill: showRailPill = true,
            hollowUp = false,
            times = asset.times,
            axisFont = 10,
            scrubLabel = null,
            tone = asset.up ? "var(--fin-up)" : "var(--fin-down)",
        } = opts;
        const id = `mc-${++svgUid}`;
        const pts = asset.series;
        const padL = 8;
        const padR = rail ? 56 : 12;
        const padT = 14;
        const padB = showTimes ? 22 : 10;
        const cw = w - padL - padR;
        const ch = h - padT - padB;

        const minRaw = Math.min(...pts, asset.prev);
        const maxRaw = Math.max(...pts, asset.prev);
        const margin = (maxRaw - minRaw) * 0.14 || 1;
        const min = minRaw - margin;
        const max = maxRaw + margin;
        const xOf = (i) => padL + (i / (pts.length - 1)) * cw;
        const yOf = (v) => padT + ch - ((v - min) / (max - min)) * ch;

        const prevY = yOf(asset.prev);
        const lastX = xOf(pts.length - 1);
        const lastY = yOf(pts[pts.length - 1]);

        const fmtAxis = (v) => {
            if (asset.suffixUnit === "%") return v.toFixed(2) + "%";
            if (v >= 10000) return (v / 1000).toFixed(1) + "k";
            if (v >= 1000) return Math.round(v).toLocaleString("en-US");
            return v.toFixed(1);
        };

        // Subtle horizontal gridlines + right rail ticks (decluttered whenever close to the live price pill)
        const gridLevels = [max - (max - min) * 0.15, (max + min) / 2, min + (max - min) * 0.15];
        const gridSvg = gridLevels
            .map((v) => {
                const y = yOf(v);
                const clearOfLive = !showRailPill || Math.abs(y - lastY) >= 16;
                return `<line x1="${padL}" y1="${y.toFixed(1)}" x2="${padL + cw}" y2="${y.toFixed(1)}" stroke="var(--ink)" stroke-opacity="${isDay ? 0.055 : 0.05}" stroke-width="1"/>` +
                    (rail && clearOfLive
                        ? `<text x="${w - 4}" y="${(y + 3.5).toFixed(1)}" text-anchor="end" font-size="${axisFont}" fill="var(--ink-muted)" opacity=".78">${fmtAxis(v)}</text>`
                        : "");
            })
            .join("");

        let bodySvg = "";
        if (mode === "candle") {
            const step = cw / pts.length;
            const bw = Math.max(4.5, Math.min(9.5, step * 0.56));
            bodySvg = pts
                .map((close, i) => {
                    const open = i === 0 ? asset.prev : pts[i - 1];
                    const isUp = close >= open;
                    const c = isUp ? "var(--fin-up)" : "var(--fin-down)";
                    const wobble = ((i * 19 + 7) % 11) / 11;
                    const hi = Math.max(open, close) + (max - min) * (0.04 + wobble * 0.05);
                    const lo = Math.min(open, close) - (max - min) * (0.03 + (1 - wobble) * 0.04);
                    const x = xOf(i);
                    const yTop = yOf(Math.max(open, close));
                    const yBot = yOf(Math.min(open, close));
                    const bh = Math.max(2.5, yBot - yTop);
                    const isScrub = highlightScrubCandle && scrubIndex === i;
                    return `<line x1="${x.toFixed(1)}" y1="${yOf(hi).toFixed(1)}" x2="${x.toFixed(1)}" y2="${yOf(lo).toFixed(1)}" stroke="${c}" stroke-opacity="${isScrub ? 0.95 : 0.55}" stroke-width="${isScrub ? 1.5 : 1.2}" stroke-linecap="round"/>
                        <rect x="${(x - bw / 2).toFixed(1)}" y="${yTop.toFixed(1)}" width="${bw.toFixed(1)}" height="${bh.toFixed(1)}" rx="2.2" fill="${c}" fill-opacity="${hollowUp ? (isUp ? (isScrub ? 0.22 : 0) : isScrub ? 0.96 : 0.8) : isScrub ? 0.96 : isUp ? (isDay ? 0.72 : 0.78) : (isDay ? 0.34 : 0.42)}" stroke="${isScrub ? "var(--ink)" : c}" stroke-opacity="${isScrub ? 0.65 : 1}" stroke-width="${isScrub ? 1.3 : 1}"/>`;
                })
                .join("");
        } else {
            let d = `M ${xOf(0).toFixed(1)} ${yOf(pts[0]).toFixed(1)}`;
            for (let i = 1; i < pts.length; i++) {
                const x0 = xOf(i - 1);
                const y0 = yOf(pts[i - 1]);
                const mx = ((x0 + xOf(i)) / 2).toFixed(1);
                const my = ((y0 + yOf(pts[i])) / 2).toFixed(1);
                d += ` Q ${x0.toFixed(1)} ${y0.toFixed(1)} ${mx} ${my}`;
            }
            d += ` L ${lastX.toFixed(1)} ${lastY.toFixed(1)}`;
            const area = `${d} L ${lastX.toFixed(1)} ${(padT + ch).toFixed(1)} L ${xOf(0).toFixed(1)} ${(padT + ch).toFixed(1)} Z`;
            bodySvg = `
                <path d="${area}" fill="url(#${id}-area)" mask="url(#${id}-fade)"/>
                <path d="${d}" fill="none" stroke="${tone}" stroke-width="6.5" opacity="${isDay ? 0.16 : 0.26}" filter="url(#${id}-blur)"/>
                <path d="${d}" fill="none" stroke="${tone}" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"/>
            `;
        }

        // Optional scrubbed crosshair callout (TradingView / Apple Stocks clarity)
        let scrubSvg = "";
        if (scrubIndex !== null && pts[scrubIndex] !== undefined) {
            const sx = xOf(scrubIndex);
            const sy = yOf(pts[scrubIndex]);
            const sv = pts[scrubIndex];
            const sLabel = scrubLabel ?? asset.currency + (sv >= 1000 ? Math.round(sv).toLocaleString("en-US") : sv.toFixed(2)) + (asset.suffixUnit || "");
            const boxX = Math.max(padL, Math.min(padL + cw - 86, sx - 43));
            scrubSvg = `
                <line x1="${sx.toFixed(1)}" y1="${padT}" x2="${sx.toFixed(1)}" y2="${padT + ch}" stroke="var(--ink)" stroke-opacity=".2" stroke-width="1" stroke-dasharray="2.5 3"/>
                ${scrubDot ? `<circle cx="${sx.toFixed(1)}" cy="${sy.toFixed(1)}" r="4.5" fill="${tone}" stroke="var(--surface-menu)" stroke-width="2"/>` : ""}
                <rect x="${boxX.toFixed(1)}" y="0" width="86" height="19" rx="9.5" fill="var(--surface-menu)" stroke="var(--glass-edge)"/>
                <text x="${(boxX + 43).toFixed(1)}" y="12.5" text-anchor="middle" font-size="10.5" font-weight="500" fill="var(--ink)">${sLabel}</text>
            `;
        }

        // Right-rail live price pill (TradingView clarity, soft Wisp pill)
        const railPill = rail && showRailPill
            ? `<rect x="${(padL + cw + 6).toFixed(1)}" y="${(lastY - 9.5).toFixed(1)}" width="48" height="19" rx="9.5" fill="${tone}" fill-opacity="${isDay ? 0.16 : 0.2}" stroke="${tone}" stroke-opacity=".42"/>
               <text x="${(padL + cw + 30).toFixed(1)}" y="${(lastY + 3.5).toFixed(1)}" text-anchor="middle" font-size="10" font-weight="600" fill="${tone}">${fmtAxis(pts[pts.length - 1])}</text>`
            : "";

        // Bottom time axis
        const timesSvg = showTimes
            ? times
                  .map((t, i) => {
                      const tx = padL + (i / (times.length - 1)) * cw;
                      const anchor = i === 0 ? "start" : i === times.length - 1 ? "end" : "middle";
                      return `<text x="${tx.toFixed(1)}" y="${h - 4}" text-anchor="${anchor}" font-size="${axisFont}" fill="var(--ink-muted)" opacity=".75">${t}</text>`;
                  })
                  .join("")
            : "";

        return `<svg class="fin-chart-svg" viewBox="0 0 ${w} ${h}" height="${h}" aria-hidden="true">
            <defs>
                <linearGradient id="${id}-area" x1="0" y1="${padT}" x2="0" y2="${padT + ch}" gradientUnits="userSpaceOnUse">
                    <stop offset="0" stop-color="${tone}" stop-opacity="${isDay ? 0.2 : 0.26}"/>
                    <stop offset="0.72" stop-color="${tone}" stop-opacity="${isDay ? 0.04 : 0.05}"/>
                    <stop offset="1" stop-color="${tone}" stop-opacity="0"/>
                </linearGradient>
                <linearGradient id="${id}-edge">
                    <stop offset="0" stop-color="white" stop-opacity="0"/>
                    <stop offset=".04" stop-color="white"/>
                    <stop offset=".96" stop-color="white"/>
                    <stop offset="1" stop-color="white" stop-opacity="0"/>
                </linearGradient>
                <mask id="${id}-fade"><rect width="${w}" height="${h}" fill="url(#${id}-edge)"/></mask>
                <filter id="${id}-blur" x="-10%" y="-30%" width="120%" height="160%"><feGaussianBlur stdDeviation="3.2"/></filter>
                <filter id="${id}-bloom" x="-60%" y="-60%" width="220%" height="220%"><feGaussianBlur stdDeviation="3.5"/></filter>
            </defs>
            ${gridSvg}
            <line x1="${padL}" y1="${prevY.toFixed(1)}" x2="${padL + cw}" y2="${prevY.toFixed(1)}" stroke="var(--ink-muted)" stroke-opacity=".3" stroke-width="1" stroke-dasharray="3 3.5"/>
            ${liveGuide ? `<line x1="${padL}" y1="${lastY.toFixed(1)}" x2="${(padL + cw + 4).toFixed(1)}" y2="${lastY.toFixed(1)}" stroke="${tone}" stroke-opacity=".35" stroke-width="1" stroke-dasharray="2 3"/>` : ""}
            ${bodySvg}
            ${
                endpointDot
                    ? `<circle cx="${lastX.toFixed(1)}" cy="${lastY.toFixed(1)}" r="10" fill="${tone}" opacity=".3" filter="url(#${id}-bloom)"/>
                       <circle cx="${lastX.toFixed(1)}" cy="${lastY.toFixed(1)}" r="4.2" fill="${tone}"/>
                       <circle cx="${lastX.toFixed(1)}" cy="${lastY.toFixed(1)}" r="1.9" fill="var(--surface-menu)"/>`
                    : ""
            }
            ${railPill}
            ${scrubSvg}
            ${timesSvg}
        </svg>`;
    }

    window.Fin = {
        icon,
        corners,
        head,
        ASSETS,
        EXTRA_ASSETS,
        ALL_ASSETS,
        CATALOG,
        MACRO,
        SENTIMENT,
        NEWS,
        bySymbol,
        assetLogo,
        flipPrice,
        toneFor,
        sparkline,
        marketChart,
        isDay,
    };
})();
