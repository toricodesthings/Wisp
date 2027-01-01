import type { Layout } from "../settings.ts";
import type { Page } from "./state.ts";

export const NOTCH = { width: 104, height: 44 };
export const GLANCE = { width: 200, height: 84 };
export const OPEN_WIDTH = { horizon: 768, vertical: 380, notes: 880 } as const;
/** Roomier than a Glance, so the eyes, the bar and the line each get air. */
export const UPDATING = { width: 256, height: 112 };
export const RADIUS = { notch: 22, glance: 28, open: 40 } as const;
export const WISP_OPEN = 64;
export const NAV_SLOTS = { horizon: 6, vertical: 2 } as const;

const EYES = 96;
const WING_PAD = 16;
const GLANCE_PAD = 20;

const snug = (width: number): number => Math.ceil(width / 4) * 4;

export const wingsSize = (wing: number) => ({
    width: Math.max(NOTCH.width, EYES + 2 * (snug(wing) + WING_PAD)),
    height: NOTCH.height,
});

export const glanceSize = (text: number) => ({
    width: Math.max(GLANCE.width, snug(text) + 2 * GLANCE_PAD),
    height: GLANCE.height,
});

export const openWidth = (layout: Layout, page: Page): number =>
    layout === "horizon" && page === "notes" ? OPEN_WIDTH.notes : OPEN_WIDTH[layout];

/** A notification's Glance; its height is measured like Open's. */
export const NOTICE = { width: 460 };
