import * as platform from "../platform/notices.ts";
import {
    isFresh,
    letGo,
    onBanner,
    onRelease,
    type Access,
    type Banner,
    type Busy,
    type Notice,
    type Shown,
} from "./notices.ts";

const ARRIVAL_MS = 5000;
/** Wisp's own card. Windows never numbers a notification below zero, so nothing is sent back to it. */
const OWN_ID = -1;
const OWN_SECONDS = 7;

class Notices {
    access = $state<Access>("ask");
    list = $state.raw<Notice[]>([]);
    /** The notification in the Glance. */
    shown = $state.raw<Shown | null>(null);
    /** The one that arrived while Wisp was open. */
    arrival = $state.raw<Banner | null>(null);
    /** Cleared here, not yet in Windows, so they can come back. */
    pending = $state.raw<number[]>([]);
    seenAt = $state(Date.now());
    items = $derived(this.list.filter((n) => !this.pending.includes(n.id)));
    fresh = $derived(isFresh(this.items, this.seenAt));
    /** The reply being typed. */
    draft = $state("");
    /** The notification whose banner is held open by text Wisp put in its reply box. */
    #held: number | null = null;
    #busy = { pointer: false, focus: false, reply: false };
    #lastId = 0;
    #arrivalTimer = 0;

    watch() {
        const stop = platform.watchNotices(
            (list) => (this.list = list),
            (banner) => this.receive(banner),
        );
        return () => {
            stop();
            this.list = [];
            this.dismiss();
        };
    }

    #open = false;
    /** While Wisp is open the page never changes: a new one shows as a chip under the bell. */
    setOpen(open: boolean) {
        if (open === this.#open) return;
        this.#open = open;
        if (open) return this.#stepAside();
        this.arrival = null;
        // A card that waited is set again, so the island shows it.
        if (this.shown) this.shown = { ...this.shown };
    }

    receive(banner: Banner | null) {
        if (!this.#open || this.shown) this.shown = onBanner(this.shown, banner, this.#busy);
        if (this.#open && banner && banner.notice.id !== this.#lastId) {
            // A call or alarm needs its buttons, which the chip does not have.
            if (banner.hold) void platform.releaseNotice();
            this.arrival = banner;
            clearTimeout(this.#arrivalTimer);
            this.#arrivalTimer = window.setTimeout(() => (this.arrival = null), ARRIVAL_MS);
        }
        if (banner) this.#lastId = banner.notice.id;
    }

    /** Says something of Wisp's own in the notification card. */
    announce(title: string, body: string) {
        const notice = {
            id: OWN_ID,
            appId: "wisp",
            app: "Wisp",
            icon: "/wisp-logo.svg",
            hue: null,
            title,
            body,
            atMs: Date.now(),
        };
        this.receive({ notice, buttons: [], reply: null, more: 0, hold: false, seconds: OWN_SECONDS });
        window.setTimeout(() => {
            if (this.shown?.banner.notice.id === OWN_ID) this.receive(null);
        }, OWN_SECONDS * 1000);
    }

    #stepAside() {
        this.#busy.pointer = this.#busy.focus = false;
        const shown = this.shown;
        // A typed reply waits, card and all, for Wisp to close.
        if (!shown || this.draft.trim()) return;
        const { id } = shown.banner.notice;
        if (!shown.ended) {
            const how = letGo(shown.banner, this.#held === id);
            if (how === "close") void platform.closeNotice(id);
            if (how === "release" || shown.next) void platform.releaseNotice();
        }
        this.dismiss();
    }

    hold(id: number) {
        this.#held = id;
        void platform.holdNotice(id);
    }

    replied() {
        this.#held = null;
        this.draft = "";
    }

    dismiss() {
        this.replied();
        this.#busy = { ...this.#busy, focus: false, reply: false };
        this.shown = null;
        this.arrival = null;
    }

    busy(what: keyof Busy, on: boolean) {
        this.#busy[what] = on;
        if (!on) this.shown = onRelease(this.shown, this.#busy);
    }

    /** The card has been answered; one that queued behind a reply takes its place. */
    #done() {
        const next = this.shown?.next;
        this.dismiss();
        if (next) this.shown = { banner: next, ended: false, next: null };
    }

    close(id: number) {
        if (id !== OWN_ID) void platform.closeNotice(id);
        this.#done();
    }

    press(id: number, button: number) {
        void platform.pressNotice(id, button);
        this.#done();
    }

    open(id: number) {
        if (id !== OWN_ID) void platform.openNotice(id);
        this.#done();
    }

    seen() {
        this.seenAt = Date.now();
    }
}

export const notices = new Notices();
