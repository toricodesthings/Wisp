// Browser preview only. `?notice=message|mail|call|reply|app` shows one arriving.
import type { Access, Banner, Notice } from "./notices.ts";

const app = (name: string, hue: string) => ({ appId: `preview.${name}`, app: name, icon: null, hue });
const CHAT = app("Discord", "#5865f2");
const MAIL = app("Outlook", "#1f7fd4");
const CALENDAR = app("Calendar", "#c4623a");
const CALLS = app("Teams", "#6a62c8");

const minutesAgo = (n: number) => Date.now() - n * 60_000;

const LIST: Notice[] = [
    {
        ...CHAT,
        id: 1,
        title: "Maya Chen",
        body: "I found the tickets, they were in the other bag",
        atMs: minutesAgo(4),
    },
    { ...CALENDAR, id: 2, title: "Dentist", body: "Tomorrow, 9:30 AM · Bloor Street Dental", atMs: minutesAgo(12) },
    {
        ...CHAT,
        id: 3,
        title: "Film club",
        body: "Sam: voting closes tonight, it's a tie so far",
        atMs: minutesAgo(26),
    },
    { ...MAIL, id: 4, title: "Library", body: "Two items are due on Thursday.", atMs: minutesAgo(71) },
];

const banner = (from: ReturnType<typeof app>, title: string, body: string, extra: Partial<Banner> = {}): Banner => ({
    notice: { ...from, id: 100, title, body, atMs: Date.now() },
    buttons: [],
    reply: null,
    more: 0,
    hold: false,
    seconds: 5,
    ...extra,
});

const BANNERS: Record<string, () => Banner> = {
    message: () =>
        banner(CHAT, "Maya Chen", "Train gets in at 6:40. Want to grab dinner before the show, or meet at the doors?"),
    mail: () =>
        banner(MAIL, "Priya Nair", "Lease renewal: the signed copy is attached.", {
            buttons: ["Mark as read", "Flag"],
        }),
    call: () => banner(CALLS, "Jonas Weber", "Incoming call", { buttons: ["Accept", "Decline"], hold: true }),
    reply: () => banner(CALLS, "Sam Ortiz", "Are you still up for the call at 3?", { reply: "Reply to Sam" }),
    app: () => banner(app("Steam", "#3a6f95"), "Download complete", "Outer Wilds is ready to play", { more: 2 }),
};

export function call(cmd: string): Access | undefined {
    return cmd === "notices_access" || cmd === "notices_request" ? "allowed" : undefined;
}

export function watch(onList: (list: Notice[]) => void, onBanner: (banner: Banner | null) => void) {
    onList(LIST);
    const make = BANNERS[new URLSearchParams(location.search).get("notice") ?? ""];
    if (!make) return () => {};
    let end = 0;
    const start = window.setTimeout(() => {
        const shown = make();
        onList([shown.notice, ...LIST]);
        onBanner(shown);
        if (!shown.hold) end = window.setTimeout(() => onBanner(null), shown.seconds * 1000);
    }, 600);
    return () => {
        clearTimeout(start);
        clearTimeout(end);
    };
}
