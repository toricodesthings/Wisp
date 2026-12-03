import type { Layout } from "../settings.ts";
import type { Page } from "./state.ts";

export const NOTCH = { width: 104, height: 44 };
export const LIVE = { width: 220, height: 44 };
export const PEEK = { width: 300, height: 44 };
export const GLANCE = { width: 200, height: 84 };
export const OPEN_WIDTH = { horizon: 768, vertical: 380, notes: 880 } as const;
export const RADIUS = { notch: 18, glance: 24, open: 34 } as const;
export const WISP_OPEN = 64;
export const NAV_SLOTS = { horizon: 6, vertical: 2 } as const;

export const openWidth = (layout: Layout, page: Page): number =>
    layout === "horizon" && page === "notes" ? OPEN_WIDTH.notes : OPEN_WIDTH[layout];
