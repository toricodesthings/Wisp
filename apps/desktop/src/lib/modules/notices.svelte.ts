import * as platform from "../platform/notices.ts";
import { settings } from "../settings.svelte.ts";
import {
    isFresh,
    onBanner,
    onRelease,
    type Access,
    type Banner,
    type Busy,
    type Notice,
    type Shown,
} from "./notices.ts";

const UNDO_MS = 5000;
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
    #busy = { pointer: false, focus: false, reply: false };
    #lastId = 0;
    #undoTimer = 0;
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
        if (open) this.dismiss();
        else this.arrival = null;
    }

    receive(banner: Banner | null) {
        if (!this.#open) {
            this.shown = onBanner(this.shown, banner, this.#busy);
        } else if (banner && banner.notice.id !== this.#lastId) {
            this.arrival = banner;
            clearTimeout(this.#arrivalTimer);
            this.#arrivalTimer = window.setTimeout(() => (this.arrival = null), ARRIVAL_MS);
        }
        if (banner) this.#lastId = banner.notice.id;
    }

    dismiss() {
        this.#busy = { ...this.#busy, focus: false, reply: false };
        this.shown = null;
        this.arrival = null;
    }

    busy(what: keyof Busy, on: boolean) {
        this.#busy[what] = on;
        if (!on) this.shown = onRelease(this.shown, this.#busy);
    }

    close(id: number) {
        this.dismiss();
        void platform.closeNotice(id);
    }

    press(id: number, button: number) {
        this.dismiss();
        void platform.pressNotice(id, button);
    }

    async open(id: number) {
        this.dismiss();
        // Windows drops a notification once it has been opened.
        if (await platform.openNotice(id)) await platform.removeNotices([id]);
    }

    async refresh() {
        this.access = await platform.noticeAccess();
        if (settings.notifications === "on") await platform.resendNotices();
    }

    async turnOn() {
        this.access = await platform.requestNoticeAccess();
        if (this.access === "allowed") settings.notifications = "on";
    }

    clear(ids: number[]) {
        this.pending = [...this.pending, ...ids];
        clearTimeout(this.#undoTimer);
        this.#undoTimer = window.setTimeout(() => void this.#commit(), UNDO_MS);
    }

    undo() {
        clearTimeout(this.#undoTimer);
        this.pending = [];
    }

    async #commit() {
        const ids = this.pending;
        await platform.removeNotices(ids);
        this.pending = this.pending.filter((id) => !ids.includes(id));
    }

    seen() {
        this.seenAt = Date.now();
    }
}

export const notices = new Notices();
