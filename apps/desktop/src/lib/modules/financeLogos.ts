export type AssetLogoDef = {
    svg: string;
    dark: { tone: string; ink: string };
    day: { tone: string; ink: string };
};

export type ResolvedLogo = {
    svg: string | null;
    monogram: string | null;
    tone: string;
    ink: string;
};

const TREASURY_SVG =
    '<path d="M6.2 9.4 12 6.2l5.8 3.2H6.2Z" fill="currentColor" opacity=".88"/><path d="M8.2 11v4.4M12 11v4.4M15.8 11v4.4M6.5 17h11" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/>';

const TREASURY_TONE = {
    dark: { tone: "#9fb4d8", ink: "#b8cbe8" },
    day: { tone: "#48638c", ink: "#3c547a" },
};

export const ASSET_LOGOS: Readonly<Record<string, AssetLogoDef>> = {
    NVDA: {
        dark: { tone: "#86d46b", ink: "#9fe386" },
        day: { tone: "#4d8a14", ink: "#3d730a" },
        svg: '<path d="M5.2 12.2c1.6-2.8 4.4-4.5 7.7-4.5 2.4 0 4.5.9 6.1 2.4-1.3 2.5-3.9 4.2-7 4.2-2.2 0-4.1-.8-5.4-2.1" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round"/><path d="M9.1 12.1c.9-1.3 2.3-2.1 3.9-2.1 1.3 0 2.4.5 3.3 1.3-.8 1.2-2.2 2-3.8 2-1.1 0-2.1-.4-2.9-1.1" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/><circle cx="12.7" cy="11.8" r="1.15" fill="currentColor"/>',
    },
    BTC: {
        dark: { tone: "#f7a948", ink: "#ffc06a" },
        day: { tone: "#c96e08", ink: "#a65400" },
        svg: '<path d="M10.4 5.5v13M13.2 5.5v13M8.4 7.6h5.5a2.35 2.35 0 0 1 0 4.7H8.4M8.4 12.3h6.1a2.45 2.45 0 0 1 0 4.9H8.4" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"/>',
    },
    AAPL: {
        dark: { tone: "#cfd8e6", ink: "#eef2f8" },
        day: { tone: "#5a6472", ink: "#323a46" },
        svg: '<path d="M12.3 7.6c.4-1.3 1.4-2.2 2.6-2.4-.1 1.3-.9 2.3-2.1 2.6-.2 0-.4.1-.5-.2Z" fill="currentColor"/><path d="M15.6 12.2c0-1.4.9-2.2 1.7-2.6-.8-1.1-2-1.4-3-1.4-1.1 0-1.9.6-2.4.6s-1.2-.6-2.1-.6c-1.5 0-3 1.2-3 3.7 0 2.5 1.5 5.6 3.1 5.6.8 0 1.2-.5 2.1-.5s1.2.5 2.1.5c1.3 0 2.4-2 2.8-3.2-1.1-.5-1.3-1.5-1.3-2.1Z" fill="currentColor"/>',
    },
    ETH: {
        dark: { tone: "#a8b2ff", ink: "#c4cbff" },
        day: { tone: "#5258b5", ink: "#4449a3" },
        svg: '<polygon points="12,4.4 17.2,12.2 12,15.1 6.8,12.2" fill="currentColor" opacity=".88"/><polygon points="12,16.5 17.2,13.6 12,19.8 6.8,13.6" fill="currentColor" opacity=".62"/>',
    },
    SOL: {
        dark: { tone: "#80dfc8", ink: "#8ae8d0" },
        day: { tone: "#4d78b0", ink: "#266e66" },
        svg: '<path d="M7.6 8.3h9.6l-1.5 1.9H6.1l1.5-1.9ZM6.1 11.4h9.6l1.5 1.9H7.6l-1.5-1.9ZM7.6 14.5h9.6l-1.5 1.9H6.1l1.5-1.9Z" fill="currentColor"/>',
    },
    MSFT: {
        dark: { tone: "#8abef2", ink: "#a7d2fa" },
        day: { tone: "#4677ad", ink: "#2e5e94" },
        svg: '<rect x="6.5" y="6.5" width="4.8" height="4.8" rx="1" fill="currentColor" opacity=".95"/><rect x="12.7" y="6.5" width="4.8" height="4.8" rx="1" fill="currentColor" opacity=".78"/><rect x="6.5" y="12.7" width="4.8" height="4.8" rx="1" fill="currentColor" opacity=".72"/><rect x="12.7" y="12.7" width="4.8" height="4.8" rx="1" fill="currentColor" opacity=".56"/>',
    },
    TSLA: {
        dark: { tone: "#ea8d8d", ink: "#f2a4a4" },
        day: { tone: "#b84444", ink: "#a33333" },
        svg: '<path d="M5.8 8.2c2.1-.9 4.2-1.3 6.2-1.3s4.1.4 6.2 1.3l-.6 1.2c-1.8-.6-3.7-.9-5.6-.9s-3.8.3-5.6.9l-.6-1.2Z" fill="currentColor"/><path d="M9.6 10.2h4.8L12 18.2l-2.4-8Z" fill="currentColor"/>',
    },
    LINK: {
        dark: { tone: "#85abff", ink: "#a3c0ff" },
        day: { tone: "#3c62b8", ink: "#2c4fa0" },
        svg: '<polygon points="12,5 17.8,8.4 17.8,15.6 12,19 6.2,15.6 6.2,8.4" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linejoin="round"/>',
    },
    XAU: {
        dark: { tone: "#ffc98a", ink: "#ffd69e" },
        day: { tone: "#a86408", ink: "#965400" },
        svg: '<path d="M6.4 15.8h11.2l-1.5-4.4H7.9l-1.5 4.4Z" fill="currentColor" opacity=".88"/><path d="M8.8 10.2h6.4l-1.1-2.8H9.9l-1.1 2.8Z" fill="currentColor" opacity=".58"/>',
    },
    XAG: {
        dark: { tone: "#c5d1e0", ink: "#dce4f0" },
        day: { tone: "#677385", ink: "#4d596b" },
        svg: '<path d="M6.4 15.8h11.2l-1.5-4.4H7.9l-1.5 4.4Z" fill="currentColor" opacity=".82"/><path d="M8.8 10.2h6.4l-1.1-2.8H9.9l-1.1 2.8Z" fill="currentColor" opacity=".5"/>',
    },
    US10Y: { ...TREASURY_TONE, svg: TREASURY_SVG },
    US5Y: { ...TREASURY_TONE, svg: TREASURY_SVG },
    US30Y: { ...TREASURY_TONE, svg: TREASURY_SVG },
    US3M: { ...TREASURY_TONE, svg: TREASURY_SVG },
    SPY: {
        dark: { tone: "#7dd4a8", ink: "#9be3be" },
        day: { tone: "#2d7c5c", ink: "#1f684a" },
        svg: '<path d="M6.5 15.5 10.2 11.8 12.8 14 17.5 8.5" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"/><path d="M14.3 8.5h3.2v3.2" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"/>',
    },
    AVAX: {
        dark: { tone: "#f08c8c", ink: "#f7a8a8" },
        day: { tone: "#c43e3e", ink: "#a32e2e" },
        svg: '<path d="M12 5.6 17.8 16.8h-3.4l-2.4-4.6-2.4 4.6H6.2L12 5.6Z" fill="currentColor" opacity=".9"/><circle cx="15.8" cy="15.2" r="1.5" fill="currentColor" opacity=".68"/>',
    },
};

export function logoFor(symbol: string, mode: "dark" | "day"): ResolvedLogo {
    const key = symbol.trim().toUpperCase();
    const entry = ASSET_LOGOS[key];
    if (entry) {
        const palette = entry[mode];
        return { svg: entry.svg, monogram: null, tone: palette.tone, ink: palette.ink };
    }
    return {
        svg: null,
        monogram: key.replace(/[^A-Z0-9]/g, "").slice(0, 2) || "?",
        tone: "var(--accent)",
        ink: "var(--accent)",
    };
}
