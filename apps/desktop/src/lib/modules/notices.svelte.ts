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
        this.#open = open;
        if (!open) {
            this.arrival = null;
            return;
        }
        this.#handBack();
        this.dismiss();
    }

    receive(banner: Banner | null) {
        if (!this.#open) {
            this.shown = onBanner(this.shown, banner, this.#busy);
        } else if (banner && banner.notice.id !== this.#lastId) {
            // A call or alarm needs its buttons, which the chip does not have.
            if (banner.hold) void platform.releaseNotice(banner.notice.id, "");
            this.arrival = banner;
            clearTimeout(this.#arrivalTimer);
            this.#arrivalTimer = window.setTimeout(() => (this.arrival = null), ARRIVAL_MS);
        }
        if (banner) this.#lastId = banner.notice.id;
    }

    #handBack() {
        const shown = this.shown;
        if (!shown || shown.ended) return;
        const { id } = shown.banner.notice;
        const how = letGo(shown.banner, this.draft, this.#held === id);
        if (how === "release") void platform.releaseNotice(id, this.draft);
        else if (how === "close") void platform.closeNotice(id);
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

    close(id: number) {
        void platform.closeNotice(id);
        const next = this.shown?.next;
        this.dismiss();
        if (next) this.shown = { banner: next, ended: false, next: null };
    }

    press(id: number, button: number) {
        this.dismiss();
        void platform.pressNotice(id, button);
    }

    async open(id: number) {
        const live = this.shown?.banner.notice.id === id && !this.shown.ended;
        this.dismiss();
        // Windows drops one opened through its banner. Without the banner only the app starts, so it stays listed.
        if ((await platform.openNotice(id)) && live) await platform.removeNotices([id]);
    }

    seen() {
        this.seenAt = Date.now();
    }
}

export const notices = new Notices();
