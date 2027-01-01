// Preview mail for the Mail options: every awkward case once (long names and subjects, no subject, threads, other scripts, a code).
import { MODULE_TABS } from "../../../../apps/desktop/src/lib/island/modules.ts";
import { relativeTime } from "../../../../apps/desktop/src/lib/modules/notes.ts";
import type { IconName } from "../../../../apps/desktop/src/lib/ui/icons.ts";

export type Tab = "primary" | "promotions" | "social" | "updates";
export type Person = { name: string; address: string };
export type Message = { from: Person; atMs: number; text: string[]; files?: string[] };
export type Mail = {
    id: number;
    tab: Tab;
    subject: string;
    messages: Message[];
    unread: boolean;
    star: boolean;
    code?: { service: string; value: string };
};
export type Source = "live" | "loading" | "empty" | "offline" | "stale" | "expired" | "out" | "waiting";

// Mail is not in the app's icon set yet; each option's icons.ts adds these names.
const added = (name: string) => name as IconName;
export const GLYPH = {
    mail: added("mail"),
    read: added("mailOpen"),
    archive: added("archive"),
    star: added("starLine"),
    starred: added("starFill"),
    reply: added("reply"),
    write: added("pen"),
    file: added("clip"),
};
export const TABS: { id: Tab; label: string; icon: IconName }[] = [
    { id: "primary", label: "Primary", icon: added("inbox") },
    { id: "promotions", label: "Promotions", icon: added("tag") },
    { id: "social", label: "Social", icon: added("people") },
    { id: "updates", label: "Updates", icon: "info" },
];
Object.assign(MODULE_TABS, { mail: { id: "mail", label: "Mail", icon: GLYPH.mail } });

export const ME: Person = { name: "You", address: "you@example.com" };
const who = (name: string, address: string): Person => ({ name, address });
const ago = (minutes: number) => Date.now() - minutes * 60_000;
const DAY = 1440;

const PRIYA = who("Priya Nair", "priya@nairproperty.example");
const TOM = who("Tom Nair", "tom@nairproperty.example");
const MAYA = who("Maya Chen", "maya.chen@example.com");

let made = 0;
const mail = (tab: Tab, subject: string, messages: Message[], extra: Partial<Mail> = {}): Mail => ({
    id: ++made,
    tab,
    subject,
    messages,
    unread: false,
    star: false,
    ...extra,
});
const one = (from: Person, minutes: number, ...text: string[]): Message[] => [{ from, atMs: ago(minutes), text }];

export const INBOX: Mail[] = [
    mail(
        "primary",
        "Your sign-in code",
        one(
            who("Fernhill", "no-reply@fernhill.example"),
            1,
            "Your sign-in code is 482 913. It works for 10 minutes.",
            "If you didn't ask for it, you can ignore this mail. Nobody can sign in without the code.",
        ),
        { unread: true, code: { service: "Fernhill", value: "482 913" } },
    ),
    mail(
        "primary",
        "Lease renewal",
        [
            { from: PRIYA, atMs: ago(2 * DAY + 90), text: ["Hi,", "The new lease is ready. Same rent, twelve more months. Could you sign by Friday?"] },
            { from: ME, atMs: ago(DAY + 200), text: ["Signed this morning. Is the storage locker still included?"] },
            {
                from: TOM,
                atMs: ago(14),
                text: [
                    "Hi,",
                    "Lease renewal: the signed copy is attached. The storage locker stays included, and I added it on page 3 so it's in writing this time.",
                    "Two small things before the new term starts on February 1:",
                    "The building is replacing the lobby door on January 12. Your fob keeps working, but the code for visitors changes that day. I'll send the new one the evening before.",
                    "We also need a date for the yearly smoke alarm check. It takes ten minutes and someone has to be home. Any weekday after 4 works for us, or a Saturday morning if that's easier.",
                    "Thanks for being so quick with the signature.",
                    "Tom",
                ],
                files: ["Lease 2027, signed.pdf"],
            },
        ],
        { unread: true },
    ),
    mail("primary", "", one(MAYA, 38, "Train gets in at 6:40. Want to grab dinner before the show, or meet at the doors?"), { unread: true }),
    mail("primary", "週末の写真と、次に会う日の相談です", one(who("田中 美咲", "misaki@example.jp"), 130, "週末はありがとう。写真を選んだので送ります。", "次は二月の最初の土曜日はどうですか。駅の近くに新しい喫茶店ができました。"), { star: true }),
    mail(
        "primary",
        "Two items are due on Thursday, and one hold is ready for pickup until the end of next week at the front desk",
        one(
            who("Bloor and Gladstone Library Branch, Holds and Renewals Desk", "holds-and-renewals@bloor-gladstone-library.example"),
            265,
            "Two items are due on Thursday: The Left Hand of Darkness, and A Field Guide to Getting Lost.",
            "One hold is ready at the front desk: The Summer Book. We keep it until the end of next week.",
        ),
    ),
    mail("primary", "موعد العشاء يوم الجمعة", one(who("ليلى حداد", "layla@example.com"), DAY + 60, "مرحبا، هل يناسبك العشاء يوم الجمعة الساعة السابعة؟", "سأحجز طاولة لأربعة أشخاص.")),
    mail("primary", "Friday's call, moved to 3", one(who("Jonas Weber", "jonas@weber.example"), DAY + 300, "Can we do 3 instead of 2 on Friday? Same link.", "Nothing to prepare. I'll bring the numbers.")),
    mail("primary", "Dentist, January 14 at 9:30", one(who("Bloor Street Dental", "desk@bloordental.example"), 3 * DAY, "See you on January 14 at 9:30. Reply to this mail if you need another time.")),
    mail("promotions", "The winter roast is back", one(who("Kestrel Coffee", "hello@kestrel.example"), 190, "Our winter roast is back until the end of February: dried fig, dark honey, a little smoke.", "Shipping is free on two bags."), { unread: true }),
    mail("promotions", "Records under $15 this week", one(who("Northlight Records", "shop@northlight.example"), DAY + 20, "Forty used records came in on Monday. Most are under $15.")),
    mail("social", "Voting closes tonight", one(who("Film club", "club@filmclub.example"), 85, "Sam: voting closes tonight, and it's a tie so far between Paprika and Tampopo.")),
    mail("updates", "Your parcel arrives tomorrow", one(who("Parcel desk", "track@parceldesk.example"), 60, "Your parcel from Kestrel Coffee arrives tomorrow between 10 and 2. Nobody needs to sign for it."), { unread: true }),
    mail("updates", "Receipt for January", one(who("Mistwood", "billing@mistwood.example"), 2 * DAY, "Your plan is free, so there is nothing to pay. This is your record for January.")),
];

export const arriving = (): Mail =>
    mail("primary", "Spare keys", one(who("Ines Duarte", "ines@example.com"), 0, "I left the spare keys with Maya. The blue one is the front door."), { unread: true });

export const last = (m: Mail) => m.messages[m.messages.length - 1];
export const sender = (m: Mail) => m.messages.findLast((x) => x.from !== ME)?.from ?? ME;
export const others = (m: Mail) => [...new Set(m.messages.map((x) => x.from).filter((p) => p !== ME))];
export const names = (m: Mail) => (others(m).length > 1 ? others(m).toReversed().map(first).join(", ") : sender(m).name);
export const first = (p: Person) => (/^[A-Z][a-z]+ [A-Z][a-z]+$/.test(p.name) ? p.name.split(" ")[0] : p.name);
/** Machines that say so get no reply box. */
export const answers = (m: Mail) => !/^no-?reply@/i.test(sender(m).address);
export const snippet = (m: Mail) => last(m).text.filter((t) => t.length > 4).join(" ");
export const title = (m: Mail) => m.subject || "No subject";
export const time = (atMs: number) => relativeTime(atMs).replace(" ago", "").replace("Just now", "now");
export const matches = (m: Mail, q: string) =>
    [m.subject, ...m.messages.flatMap((x) => [x.from.name, x.from.address, ...x.text])].join(" ").toLowerCase().includes(q.trim().toLowerCase());
