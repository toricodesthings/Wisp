import {
    control,
    cover,
    currentMedia,
    onMedia,
    seek as seekMedia,
    type MediaAction,
    type MediaPayload,
} from "../platform/media.ts";
import type { Layout } from "../settings.ts";
import { bottomSlot, currentPosition, type BottomSlot } from "./media.ts";

const EVER_KEY = "wisp.everPlayed";

function readEver(): boolean {
    try {
        return typeof localStorage !== "undefined" && localStorage.getItem(EVER_KEY) === "1";
    } catch {
        return false;
    }
}

function writeEver() {
    try {
        if (typeof localStorage !== "undefined") localStorage.setItem(EVER_KEY, "1");
    } catch {
        // Storage may be unavailable.
    }
}

let session = $state<MediaPayload | null>(null);
let everPlayed = $state(readEver());
let startedAt = $state<number | null>(null);
let startGapMs: number | null = null;
let stoppedAt: number | null = null;
let coverUrl = $state<string | null>(null);
let coverColor = $state<string | null>(null);
let lastCoverId = 0;

function extractColor(url: string) {
    const img = new Image();
    img.onload = () => {
        const canvas = document.createElement("canvas");
        canvas.width = 1;
        canvas.height = 1;
        const ctx = canvas.getContext("2d");
        if (!ctx) return;
        ctx.drawImage(img, 0, 0, 1, 1);
        const [r, g, b] = ctx.getImageData(0, 0, 1, 1).data;
        coverColor = `rgb(${r} ${g} ${b})`;
    };
    img.src = url;
}

async function refreshCover(id: number) {
    if (id === 0) {
        if (coverUrl) URL.revokeObjectURL(coverUrl);
        coverUrl = null;
        coverColor = null;
        lastCoverId = 0;
        return;
    }
    if (id === lastCoverId) return;
    lastCoverId = id;
    const blob = await cover();
    if (!blob || id !== lastCoverId) return;
    const nextUrl = URL.createObjectURL(blob);
    if (coverUrl) URL.revokeObjectURL(coverUrl);
    coverUrl = nextUrl;
    extractColor(nextUrl);
}

function applyMedia(next: MediaPayload | null) {
    const wasPlaying = session?.playing ?? false;
    if (wasPlaying && !next?.playing) stoppedAt = Date.now();
    session = next;
    if (next) {
        if (!everPlayed) {
            everPlayed = true;
            writeEver();
        }
        if (next.playing && !wasPlaying) {
            startGapMs = stoppedAt === null ? null : Date.now() - stoppedAt;
            startedAt = Date.now();
        }
        void refreshCover(next.coverId);
    } else {
        void refreshCover(0);
    }
}

onMedia(applyMedia);
void currentMedia().then((initial) => {
    if (initial && session === null) applyMedia(initial);
});

export const media = {
    get session() {
        return session;
    },
    get everPlayed() {
        return everPlayed;
    },
    get startedAt() {
        return startedAt;
    },
    get startGapMs() {
        return startGapMs;
    },
    get coverUrl() {
        return coverUrl;
    },
    get coverColor() {
        return coverColor;
    },
    get slot() {
        return bottomSlot(session !== null, everPlayed);
    },
    slotFor(layout: Layout): BottomSlot {
        return bottomSlot(session !== null, everPlayed, layout);
    },
    positionAt(nowMs: number): number {
        return session
            ? currentPosition(session.positionMs, session.durationMs, session.updatedAt, session.playing, nowMs)
            : 0;
    },
    control(action: MediaAction) {
        void control(action);
    },
    async seek(positionMs: number): Promise<boolean> {
        if (!session) return false;
        const clamped =
            session.durationMs > 0
                ? Math.min(session.durationMs, Math.max(0, Math.round(positionMs)))
                : Math.max(0, Math.round(positionMs));
        session = { ...session, positionMs: clamped, updatedAt: Date.now() };
        return seekMedia(clamped);
    },
};
