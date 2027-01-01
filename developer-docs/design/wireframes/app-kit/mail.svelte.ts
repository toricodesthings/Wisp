// One inbox for every Mail option: the same actions, keys, undo and source states, so only the design differs.
import { INBOX, ME, answers, arriving, first, last, matches, others, sender, title, type Mail, type Source, type Tab } from "./mail.ts";

/** `re` is the mail a reply grew out of. */
type Draft = { to: string; subject: string; text: string; re?: number };
const BLANK: Draft = { to: "", subject: "", text: "" };
const UNDO_MS = 8000;

const query = new URLSearchParams(location.search);

export class MailDesk {
    source = $state<Source>((query.get("state") as Source | null) ?? "live");
    mails = $state.raw<Mail[]>(INBOX);
    tab = $state<Tab>((query.get("tab") as Tab | null) ?? "primary");
    find = $state("");
    openId = $state<number | null>(null);
    writing = $state(query.get("view") === "write");
    replying = $state(false);
    /** Words typed are kept per mail, whatever else happens. */
    replies = $state<Record<number, string>>({});
    everyone = $state(false);
    draft = $state<Draft>({ ...BLANK });
    fault = $state("");
    done = $state<{ text: string; undo?: () => void } | null>(null);
    copied = $state<number | null>(null);
    checking = $state(false);
    /** A copied code has done its job. */
    #used = $state<number | null>(null);
    /** Drafts waiting behind the one being written. */
    #aside: Draft[] = [];
    /** The open mail was picked, not merely first in a tab. */
    #chosen = false;
    /** Options with a reading area always have a mail open. */
    #reads: boolean;
    /** Marked by hand, so moving on leaves it alone. */
    #kept = new Set<number>();
    #timer = 0;

    constructor(reads: boolean) {
        this.#reads = reads;
        this.find = query.get("find") ?? "";
        const asked = Number(query.get("mail"));
        if (asked) this.openId = asked;
        else if (reads) this.openId = this.list[0]?.id ?? null;
        this.replying = query.get("view") === "reply";
    }

    list = $derived(
        this.source === "empty"
            ? []
            : this.mails.filter((m) => (this.find.trim() ? matches(m, this.find) : m.tab === this.tab)),
    );
    open = $derived(this.mails.find((m) => m.id === this.openId) ?? null);
    at = $derived(this.list.findIndex((m) => m.id === this.openId));
    after = $derived(this.list[this.at + 1] ?? null);
    offline = $derived(this.source === "offline");
    /** The code to offer above everything else, until it is copied or its own mail is open. */
    offer = $derived.by(() => (this.code && this.code.id !== this.openId && this.source !== "loading" && !this.find.trim() ? this.code : null));
    code = $derived(this.source === "empty" ? null : (this.mails.find((m) => m.code && m.id !== this.#used && Date.now() - last(m).atMs < 600_000) ?? null));
    hasDraft = $derived([this.draft.to, this.draft.subject, this.draft.text].some((v) => v.trim()));

    #change(id: number, part: Partial<Mail>) {
        this.mails = this.mails.map((m) => (m.id === id ? { ...m, ...part } : m));
    }

    #say(text: string, undo?: () => void) {
        clearTimeout(this.#timer);
        this.done = { text, undo };
        this.#timer = window.setTimeout(() => (this.done = null), UNDO_MS);
    }

    #leave(id: number | null) {
        const before = this.open;
        if (before && before.id !== id && !this.#kept.has(before.id)) this.#change(before.id, { unread: false });
    }

    show = (id: number | null) => {
        this.#leave(id);
        this.#chosen = true;
        this.openId = id;
        this.replying = false;
        this.everyone = false;
        this.writing = false;
    };

    step = (by: 1 | -1) => {
        const to = this.list[this.at < 0 ? 0 : this.at + by];
        if (to) this.show(to.id);
    };

    pick = (tab: Tab) => {
        if (this.#chosen) this.#leave(null);
        this.#chosen = false;
        this.tab = tab;
        this.openId = this.#reads ? (this.list[0]?.id ?? null) : null;
        this.replying = false;
        this.everyone = false;
        this.writing = false;
    };

    /** In a reading option the first match comes to the top; passing over a mail this way doesn't read it. */
    search = (text: string) => {
        this.find = text;
        this.writing = false;
        if (!this.#reads || this.at >= 0) return;
        this.#chosen = false;
        this.openId = this.list[0]?.id ?? null;
    };

    #drop(m: Mail, text: string) {
        if (this.offline) return;
        const { openId } = this;
        const below = this.mails[this.mails.indexOf(m) + 1];
        const rest = this.list.filter((x) => x.id !== m.id);
        const here = this.list.findIndex((x) => x.id === m.id);
        this.mails = this.mails.filter((x) => x.id !== m.id);
        if (openId === m.id) {
            this.openId = this.#reads ? ((rest[here] ?? rest[here - 1])?.id ?? null) : null;
            this.replying = false;
        }
        const landed = this.openId;
        // Only this mail goes back; whatever arrived or changed since stays.
        this.#say(text, () => {
            const at = below ? this.mails.findIndex((x) => x.id === below.id) : this.mails.length;
            this.mails = this.mails.toSpliced(at, 0, m);
            if (this.openId === landed) this.openId = openId;
        });
    }

    archive = (m: Mail) => this.#drop(m, "Archived");
    trash = (m: Mail) => this.#drop(m, "Moved to Trash");
    star = (m: Mail) => this.offline || this.#change(m.id, { star: !m.star });
    flip = (m: Mail) => {
        if (this.offline) return;
        this.#kept.add(m.id);
        this.#change(m.id, { unread: !m.unread });
    };

    undo = () => {
        this.done?.undo?.();
        this.done = null;
    };

    reply = (m: Mail) => {
        const text = this.replies[m.id]?.trim();
        if (!text || this.offline) return;
        const to = this.everyone ? "everyone" : first(sender(m));
        const sent = { from: ME, atMs: Date.now(), text: [text] };
        this.#change(m.id, { unread: false, messages: [...m.messages, sent] });
        this.replies[m.id] = "";
        this.replying = false;
        this.#say(`Reply sent to ${to}`, () => {
            const now = this.mails.find((x) => x.id === m.id);
            if (now) this.#change(m.id, { messages: now.messages.filter((x) => x !== sent) });
            this.replies[m.id] ||= text;
        });
    };

    /** A reply that outgrows one line carries its words into the composer. */
    grow = (m: Mail) => {
        const to = (this.everyone ? others(m) : [sender(m)]).map((p) => p.address).join(", ");
        const text = this.replies[m.id] ?? "";
        if (this.draft.re === m.id) this.draft.text = [this.draft.text, text].filter(Boolean).join("\n");
        else this.#begin({ to, subject: `Re: ${title(m)}`, text, re: m.id });
        this.replies[m.id] = "";
        this.replying = false;
        this.writing = true;
    };

    /** No draft is ever written over: the one in hand waits its turn. */
    #begin(draft: Draft) {
        if (this.hasDraft) this.#aside.push({ ...this.draft });
        this.draft = draft;
        this.writing = true;
    }

    #finish() {
        this.draft = this.#aside.pop() ?? { ...BLANK };
        this.writing = false;
        this.fault = "";
    }

    write = () => {
        this.writing = true;
        this.fault = "";
    };

    #knows(to: string) {
        return this.mails.flatMap(others).some((p) => p.name.toLowerCase() === to.toLowerCase());
    }

    send = () => {
        if (this.offline) return;
        const to = this.draft.to.split(",").map((t) => t.trim()).filter(Boolean);
        const wrong = to.find((t) => !/^\S+@\S+\.\S+$/.test(t) && !this.#knows(t));
        this.fault = to.length === 0 ? "Add who it goes to" : wrong ? `“${wrong}” isn't a full address` : "";
        if (this.fault) return;
        const draft = { ...this.draft };
        this.#finish();
        this.#say(`Sent to ${to.join(", ")}`, () => this.#begin(draft));
    };

    discard = () => {
        const draft = { ...this.draft };
        const had = this.hasDraft;
        this.#finish();
        if (had) this.#say("Draft discarded", () => this.#begin(draft));
    };

    copy = async (m: Mail) => {
        if (!m.code) return;
        try {
            await navigator.clipboard.writeText(m.code.value.replace(/\s/g, ""));
            this.copied = m.id;
            window.setTimeout(() => {
                this.copied = null;
                this.#used = m.id;
            }, 2000);
        } catch {
            this.#say("Couldn't copy the code");
        }
    };

    browser = () => this.#say("Opened in your browser");

    /** Something new joins the list; the open mail never moves. */
    arrive = () => {
        this.mails = [arriving(), ...this.mails];
        if (this.#reads && this.openId === null) this.openId = this.list[0]?.id ?? null;
    };

    connect = () => {
        this.source = "waiting";
    };
    finish = () => {
        this.source = "loading";
        window.setTimeout(() => (this.source = "live"), 900);
    };

    /** Looks again without taking away the mail already on screen. */
    check = () => {
        this.checking = true;
        window.setTimeout(() => {
            this.checking = false;
            this.source = "live";
        }, 900);
    };

    /** One layer at a time; false when nothing was left to close. */
    back = (): boolean => {
        if (this.writing) this.writing = false;
        else if (this.replying) this.replying = false;
        else if (this.find) this.search("");
        else if (!this.#reads && this.openId !== null) this.show(null);
        else return false;
        return true;
    };

    /** Gmail's letters, plus the arrows. `m` is the open mail, or the focused row. */
    key = (e: KeyboardEvent, m: Mail | null): boolean => {
        if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "z") return this.done?.undo ? (this.undo(), true) : false;
        if (e.ctrlKey || e.metaKey || e.altKey || this.writing || this.source === "loading") return false;
        const on = (run: (m: Mail) => unknown) => () => m && run(m);
        const run = {
            e: on(this.archive),
            Delete: on(this.trash),
            "#": on(this.trash),
            s: on(this.star),
            u: on(this.flip),
            r: on((x) => {
                if (!answers(x)) return;
                if (this.openId !== x.id) this.show(x.id);
                this.replying = true;
            }),
            c: this.write,
        }[e.key];
        if (!run) return false;
        run();
        return true;
    };
}
