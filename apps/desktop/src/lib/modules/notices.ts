export type Notice = {
    id: number;
    appId: string;
    app: string;
    /** A `data:` URL. */
    icon: string | null;
    hue: string | null;
    title: string;
    body: string;
    atMs: number;
};

export type Banner = {
    notice: Notice;
    buttons: string[];
    /** The reply box's placeholder. */
    reply: string | null;
    more: number;
    /** Windows keeps it up until it is answered. */
    hold: boolean;
    seconds: number;
};

export type Access = "unsupported" | "ask" | "denied" | "allowed";

export type GlanceNote = { kind: "own"; title: string; detail: string } | { kind: "notice"; banner: Banner };

/** `ended`: the banner has closed under the pointer, the keyboard or a draft. `next`: one that arrived while a reply was typed. */
export type Shown = { banner: Banner; ended: boolean; next: Banner | null };
export type Busy = { pointer: boolean; focus: boolean; reply: boolean };

const holds = (busy: Busy) => busy.pointer || busy.focus || busy.reply;

export function onBanner(shown: Shown | null, incoming: Banner | null, busy: Busy): Shown | null {
    if (!incoming) {
        return shown && holds(busy) ? { ...shown, ended: true, next: null } : null;
    }
    if (shown && busy.reply && incoming.notice.id !== shown.banner.notice.id) {
        return { ...shown, banner: { ...shown.banner, more: incoming.more }, next: incoming };
    }
    return { banner: incoming, ended: false, next: null };
}

export function onRelease(shown: Shown | null, busy: Busy): Shown | null {
    if (!shown || holds(busy)) return shown;
    if (shown.next) return { banner: shown.next, ended: false, next: null };
    return shown.ended ? null : shown;
}

/** What a live banner needs once Wisp stops showing it: back to Windows, closed, or nothing as it runs out by itself. */
export function letGo(banner: Banner, draft: string, held: boolean): "release" | "close" | null {
    if (draft.trim() || (banner.hold && !held)) return "release";
    return held ? "close" : null;
}

export function isFresh(list: readonly Notice[], seenAt: number): boolean {
    return list.some((n) => n.atMs > seenAt);
}
